// SPDX-License-Identifier: MIT

//! Minimal non-fungible token (NFT) contract: mint, transfer, owner_of, approve.

#![no_std]
use soroban_sdk::{contract, contracterror, contractimpl, contracttype, Address, Env};

// ─── Storage keys ─────────────────────────────────────────────────────────────

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Owner(u64),
    Approved(u64),
}

// ─── Errors ───────────────────────────────────────────────────────────────────

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    AlreadyMinted = 1,
    NotFound = 2,
    Unauthorized = 3,
}

// ─── Contract ─────────────────────────────────────────────────────────────────

#[contract]
pub struct Nft;

#[contractimpl]
impl Nft {
    /// Mint token `id` to `to`. Fails if the token already exists.
    pub fn mint(env: Env, to: Address, id: u64) -> Result<(), Error> {
        to.require_auth();
        if env.storage().persistent().has(&DataKey::Owner(id)) {
            return Err(Error::AlreadyMinted);
        }
        env.storage().persistent().set(&DataKey::Owner(id), &to);
        Ok(())
    }

    /// Return the owner of token `id`, or `Error::NotFound`.
    pub fn owner_of(env: Env, id: u64) -> Result<Address, Error> {
        env.storage()
            .persistent()
            .get(&DataKey::Owner(id))
            .ok_or(Error::NotFound)
    }

    /// Transfer token `id` from `from` to `to`.
    /// Caller must be the owner or an approved address.
    pub fn transfer(env: Env, from: Address, to: Address, id: u64) -> Result<(), Error> {
        from.require_auth();
        let owner: Address = env
            .storage()
            .persistent()
            .get(&DataKey::Owner(id))
            .ok_or(Error::NotFound)?;

        let approved: Option<Address> = env.storage().persistent().get(&DataKey::Approved(id));
        let caller_is_owner = owner == from;
        let caller_is_approved = approved.as_ref().map(|a| a == &from).unwrap_or(false);

        if !caller_is_owner && !caller_is_approved {
            return Err(Error::Unauthorized);
        }

        env.storage().persistent().set(&DataKey::Owner(id), &to);
        // Clear approval on transfer.
        env.storage().persistent().remove(&DataKey::Approved(id));
        Ok(())
    }

    /// Approve `spender` to transfer token `id`. Only the owner may approve.
    pub fn approve(env: Env, owner: Address, spender: Address, id: u64) -> Result<(), Error> {
        owner.require_auth();
        let stored_owner: Address = env
            .storage()
            .persistent()
            .get(&DataKey::Owner(id))
            .ok_or(Error::NotFound)?;
        if stored_owner != owner {
            return Err(Error::Unauthorized);
        }
        env.storage().persistent().set(&DataKey::Approved(id), &spender);
        Ok(())
    }

    /// Return the approved address for token `id`, if any.
    pub fn get_approved(env: Env, id: u64) -> Option<Address> {
        env.storage().persistent().get(&DataKey::Approved(id))
    }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::testutils::Address as _;

    fn setup() -> (Env, NftClient<'static>) {
        let env = Env::default();
        env.mock_all_auths();
        let id = env.register(Nft, ());
        let client = NftClient::new(&env, &id);
        (env, client)
    }

    // Minting a new token assigns ownership to the recipient.
    #[test]
    fn test_mint_assigns_owner() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        client.mint(&alice, &1);
        assert_eq!(client.owner_of(&1), alice);
    }

    // Minting the same token ID twice returns Error::AlreadyMinted.
    #[test]
    fn test_mint_duplicate_returns_already_minted() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        client.mint(&alice, &1);
        assert_eq!(client.try_mint(&alice, &1), Err(Ok(Error::AlreadyMinted)));
    }

    // owner_of on a non-existent token returns Error::NotFound.
    #[test]
    fn test_owner_of_missing_token_returns_not_found() {
        let (_env, client) = setup();
        assert_eq!(client.try_owner_of(&99), Err(Ok(Error::NotFound)));
    }

    // The owner can transfer their token to another address.
    #[test]
    fn test_owner_can_transfer() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        let bob = Address::generate(&env);
        client.mint(&alice, &2);
        client.transfer(&alice, &bob, &2);
        assert_eq!(client.owner_of(&2), bob);
    }

    // A non-owner who is not approved cannot transfer the token.
    #[test]
    fn test_non_owner_transfer_returns_unauthorized() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        let eve = Address::generate(&env);
        let bob = Address::generate(&env);
        client.mint(&alice, &3);
        assert_eq!(client.try_transfer(&eve, &bob, &3), Err(Ok(Error::Unauthorized)));
        // Ownership unchanged.
        assert_eq!(client.owner_of(&3), alice);
    }

    // An approved spender can transfer the token on behalf of the owner.
    #[test]
    fn test_approved_spender_can_transfer() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        let bob = Address::generate(&env);
        let spender = Address::generate(&env);
        client.mint(&alice, &4);
        client.approve(&alice, &spender, &4);
        assert_eq!(client.get_approved(&4), Some(spender.clone()));
        client.transfer(&spender, &bob, &4);
        assert_eq!(client.owner_of(&4), bob);
        // Approval cleared after transfer.
        assert_eq!(client.get_approved(&4), None);
    }

    // Only the owner can approve a spender; a non-owner attempt returns Unauthorized.
    #[test]
    fn test_non_owner_cannot_approve() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        let eve = Address::generate(&env);
        let spender = Address::generate(&env);
        client.mint(&alice, &5);
        assert_eq!(client.try_approve(&eve, &spender, &5), Err(Ok(Error::Unauthorized)));
    }

    // Transferring a non-existent token returns Error::NotFound.
    #[test]
    fn test_transfer_nonexistent_token_returns_not_found() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        let bob = Address::generate(&env);
        assert_eq!(client.try_transfer(&alice, &bob, &999), Err(Ok(Error::NotFound)));
    }
}
