// SPDX-License-Identifier: MIT
#![no_std]
use soroban_sdk::{contract, contracterror, contractimpl, contracttype, Address, Env};

#[contract]
pub struct RoyaltySplitter;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyWithdrawn = 1,
    NothingToWithdraw = 2,
    Overflow = 3,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Credit(Address),
    Withdrawn(Address),
}

#[contractimpl]
impl RoyaltySplitter {
    /// Credit a recipient's share. The amount is added to the recipient's
    /// pending balance.
    pub fn credit(env: Env, recipient: Address, amount: i128) -> Result<(), Error> {
        recipient.require_auth();
        let key = DataKey::Credit(recipient);
        let current: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        let updated = current.checked_add(amount).ok_or(Error::Overflow)?;
        env.storage().persistent().set(&key, &updated);
        Ok(())
    }

    /// Withdraw the recipient's pending balance. Each recipient is paid
    /// their share exactly once; a second withdraw with nothing pending fails.
    pub fn withdraw(env: Env, recipient: Address) -> Result<i128, Error> {
        recipient.require_auth();

        let withdrawn_key = DataKey::Withdrawn(recipient.clone());
        if env.storage().persistent().has(&withdrawn_key) {
            return Err(Error::AlreadyWithdrawn);
        }

        let credit_key = DataKey::Credit(recipient);
        let amount: i128 = env.storage().persistent().get(&credit_key).unwrap_or(0);
        if amount <= 0 {
            return Err(Error::NothingToWithdraw);
        }

        env.storage().persistent().remove(&credit_key);
        env.storage().persistent().set(&withdrawn_key, &true);

        Ok(amount)
    }

    /// Return the recipient's pending balance.
    pub fn pending(env: Env, recipient: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&DataKey::Credit(recipient))
            .unwrap_or(0)
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{
        testutils::{Address as _, MockAuth, MockAuthInvoke},
        Env, IntoVal, InvokeError,
    };

    fn setup() -> (Env, RoyaltySplitterClient<'static>, Address) {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register(RoyaltySplitter, ());
        let client = RoyaltySplitterClient::new(&env, &contract_id);
        let recipient = Address::generate(&env);
        (env, client, recipient)
    }

    #[test]
    fn withdraw_pays_share_once() {
        let (_env, client, recipient) = setup();

        client.credit(&recipient, &500);
        assert_eq!(client.pending(&recipient), 500);

        let paid = client.withdraw(&recipient);
        assert_eq!(paid, 500);
        assert_eq!(client.pending(&recipient), 0);

        // A second withdraw must fail with a contract error, not pay again.
        let result = client.try_withdraw(&recipient);
        assert_eq!(result.unwrap_err().unwrap(), Error::AlreadyWithdrawn);
    }

    #[test]
    fn withdraw_without_credit_fails() {
        let (_env, client, recipient) = setup();

        let result = client.try_withdraw(&recipient);
        assert_eq!(result.unwrap_err().unwrap(), Error::NothingToWithdraw);
    }

    #[test]
    fn credit_overflow_returns_error() {
        let (_env, client, recipient) = setup();

        client.credit(&recipient, &i128::MAX);
        let result = client.try_credit(&recipient, &1);
        assert_eq!(result.unwrap_err().unwrap(), Error::Overflow);
        // The failed credit must not change the pending balance.
        assert_eq!(client.pending(&recipient), i128::MAX);
    }

    #[test]
    fn credit_requires_auth() {
        let env = Env::default();
        let contract_id = env.register(RoyaltySplitter, ());
        let client = RoyaltySplitterClient::new(&env, &contract_id);
        let recipient = Address::generate(&env);

        assert!(client.try_credit(&recipient, &100).is_err());
    }

    // Proves a zero credit succeeds but gives the recipient nothing to withdraw.
    #[test]
    fn zero_credit_is_not_withdrawable() {
        let (_env, client, recipient) = setup();

        client.credit(&recipient, &0);

        assert_eq!(client.pending(&recipient), 0);
        let result = client.try_withdraw(&recipient);
        assert_eq!(result, Err(Ok(Error::NothingToWithdraw)));
    }

    // Proves the smallest possible share, one unit, is paid in full.
    #[test]
    fn one_unit_credit_is_paid_in_full() {
        let (_env, client, recipient) = setup();

        client.credit(&recipient, &1);

        assert_eq!(client.withdraw(&recipient), 1);
        assert_eq!(client.pending(&recipient), 0);
    }

    // Proves credits add up exactly, with no rounding, right up to i128::MAX.
    #[test]
    fn credits_accumulate_exactly_up_to_the_maximum() {
        let (_env, client, recipient) = setup();

        client.credit(&recipient, &(i128::MAX - 1));
        client.credit(&recipient, &1);

        assert_eq!(client.pending(&recipient), i128::MAX);
        assert_eq!(client.withdraw(&recipient), i128::MAX);
    }

    // Proves one recipient's withdrawal does not touch or block another recipient's share.
    #[test]
    fn recipients_are_independent() {
        let (env, client, artist) = setup();
        let producer = Address::generate(&env);
        client.credit(&artist, &700);
        client.credit(&producer, &300);

        assert_eq!(client.withdraw(&artist), 700);

        assert_eq!(client.pending(&producer), 300);
        assert_eq!(client.withdraw(&producer), 300);
    }

    // Proves a failed withdrawal does not use up the recipient's single payout.
    #[test]
    fn failed_withdraw_does_not_consume_the_payout() {
        let (_env, client, recipient) = setup();
        let result = client.try_withdraw(&recipient);
        assert_eq!(result, Err(Ok(Error::NothingToWithdraw)));

        client.credit(&recipient, &250);

        assert_eq!(client.withdraw(&recipient), 250);
    }

    // Proves the payout is once per recipient, so a credit made after withdrawing stays locked.
    #[test]
    fn credit_after_withdraw_stays_locked() {
        let (_env, client, recipient) = setup();
        client.credit(&recipient, &500);
        client.withdraw(&recipient);

        client.credit(&recipient, &200);

        let result = client.try_withdraw(&recipient);
        assert_eq!(result, Err(Ok(Error::AlreadyWithdrawn)));
        assert_eq!(client.pending(&recipient), 200);
    }

    // Proves `credit` accepts negative amounts, and that a negative balance cannot be withdrawn.
    #[test]
    fn negative_credit_lowers_the_balance() {
        let (_env, client, recipient) = setup();
        client.credit(&recipient, &500);

        client.credit(&recipient, &-501);

        assert_eq!(client.pending(&recipient), -1);
        let result = client.try_withdraw(&recipient);
        assert_eq!(result, Err(Ok(Error::NothingToWithdraw)));
    }

    // Proves a stranger's signature cannot withdraw a recipient's share.
    #[test]
    fn withdraw_rejects_the_wrong_caller() {
        let (env, client, recipient) = setup();
        let stranger = Address::generate(&env);
        client.credit(&recipient, &500);

        // From here on, only the stranger has signed the call.
        env.mock_auths(&[MockAuth {
            address: &stranger,
            invoke: &MockAuthInvoke {
                contract: &client.address,
                fn_name: "withdraw",
                args: (recipient.clone(),).into_val(&env),
                sub_invokes: &[],
            },
        }]);

        // An auth failure is a host error, not one of the contract's own error codes.
        let result = client.try_withdraw(&recipient);
        assert_eq!(result, Err(Err(InvokeError::Abort)));
        assert_eq!(client.pending(&recipient), 500);
    }
}
