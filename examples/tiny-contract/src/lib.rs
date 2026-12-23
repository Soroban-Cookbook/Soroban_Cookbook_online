// SPDX-License-Identifier: MIT

#![no_std]

use soroban_sdk::{contract, contractimpl, symbol_short, Env};

#[contract]
pub struct TinyContract;

#[contractimpl]
impl TinyContract {
    /// Return a compact fixed value.
    pub fn ping() -> u32 {
        42
    }

    /// Add two numbers without touching storage.
    pub fn add(a: u32, b: u32) -> u32 {
        a + b
    }

    /// Increment a single instance key and return the new value.
    pub fn increment(env: Env) -> u32 {
        let key = symbol_short!("count");
        let current: u32 = env.storage().instance().get(&key).unwrap_or(0);
        let next = current + 1;
        env.storage().instance().set(&key, &next);
        next
    }

    /// Return the current stored count.
    pub fn get(env: Env) -> u32 {
        let key = symbol_short!("count");
        env.storage().instance().get(&key).unwrap_or(0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{
        xdr::{ScErrorCode, ScErrorType},
        Address, Env, Error,
    };

    fn setup() -> (Env, Address, TinyContractClient<'static>) {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register(TinyContract, ());
        let client = TinyContractClient::new(&env, &contract_id);
        (env, contract_id, client)
    }

    /// The error a caller sees when a contract panics, for example on integer overflow.
    fn panic_error() -> Error {
        Error::from_type_and_code(ScErrorType::Context, ScErrorCode::InvalidAction)
    }

    #[test]
    fn test_ping_returns_fixed_value() {
        let env = Env::default();
        let contract_id = env.register(TinyContract, ());
        let client = TinyContractClient::new(&env, &contract_id);

        assert_eq!(client.ping(), 42);
    }

    #[test]
    fn test_add_sums_values() {
        let env = Env::default();
        let contract_id = env.register(TinyContract, ());
        let client = TinyContractClient::new(&env, &contract_id);

        assert_eq!(client.add(&1, &2), 3);
        assert_eq!(client.add(&10, &32), 42);
    }

    #[test]
    fn test_increment_and_get_track_storage() {
        let env = Env::default();
        let contract_id = env.register(TinyContract, ());
        let client = TinyContractClient::new(&env, &contract_id);

        assert_eq!(client.get(), 0);
        assert_eq!(client.increment(), 1);
        assert_eq!(client.get(), 1);
        assert_eq!(client.increment(), 2);
        assert_eq!(client.get(), 2);
    }

    // Proves zero is the identity for `add`, on either side.
    #[test]
    fn test_add_zero_returns_other_operand() {
        let (_env, _contract_id, client) = setup();

        assert_eq!(client.add(&0, &0), 0);
        assert_eq!(client.add(&7, &0), 7);
        assert_eq!(client.add(&0, &7), 7);
    }

    // Proves `add` reaches u32::MAX exactly and rejects a sum one unit larger.
    #[test]
    fn test_add_rejects_overflow_past_u32_max() {
        let (_env, _contract_id, client) = setup();

        assert_eq!(client.add(&(u32::MAX - 1), &1), u32::MAX);
        assert_eq!(client.try_add(&u32::MAX, &1), Err(Ok(panic_error())));
    }

    // Proves the counter reaches u32::MAX, then rejects the next call instead of wrapping to zero.
    #[test]
    fn test_increment_rejects_overflow_and_keeps_count() {
        let (env, contract_id, client) = setup();
        // Seed the counter directly; reaching this value by calling would take billions of calls.
        env.as_contract(&contract_id, || {
            env.storage()
                .instance()
                .set(&symbol_short!("count"), &(u32::MAX - 1));
        });

        assert_eq!(client.increment(), u32::MAX);
        assert_eq!(client.try_increment(), Err(Ok(panic_error())));
        assert_eq!(client.get(), u32::MAX);
    }

    // Proves `get` is read-only: the default of zero is returned, not written to storage.
    #[test]
    fn test_get_does_not_create_storage_entry() {
        let (env, contract_id, client) = setup();

        assert_eq!(client.get(), 0);

        let stored = env.as_contract(&contract_id, || {
            env.storage().instance().has(&symbol_short!("count"))
        });
        assert!(!stored);
    }

    // Proves `ping` and `add` leave the stored counter alone.
    #[test]
    fn test_pure_functions_do_not_change_count() {
        let (_env, _contract_id, client) = setup();
        client.increment();

        client.ping();
        client.add(&10, &20);

        assert_eq!(client.get(), 1);
    }

    // Proves each deployed instance has its own counter.
    #[test]
    fn test_instances_have_independent_counters() {
        let (env, _contract_id, first) = setup();
        let second = TinyContractClient::new(&env, &env.register(TinyContract, ()));

        first.increment();
        first.increment();
        second.increment();

        assert_eq!(first.get(), 2);
        assert_eq!(second.get(), 1);
    }

    // Proves `increment` never asks for authorization, so any caller can use it.
    #[test]
    fn test_increment_requires_no_auth() {
        let (env, _contract_id, client) = setup();

        client.increment();

        assert!(env.auths().is_empty());
    }
}
