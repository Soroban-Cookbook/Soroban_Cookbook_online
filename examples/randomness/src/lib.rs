// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Soroban Cookbook
#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, Address, Bytes, BytesN, Env,
    Symbol, Vec,
};

// ---------------------------------------------------------------------------
// Storage keys
// ---------------------------------------------------------------------------

#[contracttype]
enum DataKey {
    Commitment(u32, Address),
    Reveal(u32, Address),
    Participants,
    Phase,
    Round,
    Winner,
}

#[contracttype]
#[derive(Clone, PartialEq, Eq)]
pub enum Phase {
    Commit,
    Reveal,
    Done,
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

#[contracterror]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Error {
    /// Action requires the Commit phase.
    WrongPhase = 1,
    /// The revealed value does not match the stored commitment.
    CommitMismatch = 2,
    /// Participant has already committed in this round.
    AlreadyCommitted = 3,
    /// Participant has not committed; cannot reveal.
    NotCommitted = 4,
    /// Participant has already revealed.
    AlreadyRevealed = 5,
    /// Not enough reveals to pick a winner (need >= 1).
    NoReveals = 6,
}

// ---------------------------------------------------------------------------
// Contract
// ---------------------------------------------------------------------------

#[contract]
pub struct Raffle;

#[contractimpl]
impl Raffle {
    // -----------------------------------------------------------------------
    // Phase management
    // -----------------------------------------------------------------------

    /// Initialise (or reset) the raffle. Bumps the round counter so previous
    /// persistent commitments/reveals are naturally superseded.
    pub fn init(env: Env) {
        let round: u32 = env
            .storage()
            .instance()
            .get(&DataKey::Round)
            .unwrap_or(0u32)
            + 1;
        env.storage().instance().set(&DataKey::Round, &round);
        env.storage()
            .instance()
            .set(&DataKey::Phase, &Phase::Commit);
        env.storage()
            .instance()
            .set(&DataKey::Participants, &Vec::<Address>::new(&env));
    }

    /// Advance from Commit -> Reveal.
    pub fn open_reveal(env: Env) -> Result<(), Error> {
        let phase: Phase = env
            .storage()
            .instance()
            .get(&DataKey::Phase)
            .unwrap_or(Phase::Commit);
        if phase != Phase::Commit {
            return Err(Error::WrongPhase);
        }
        env.storage()
            .instance()
            .set(&DataKey::Phase, &Phase::Reveal);
        Ok(())
    }

    // -----------------------------------------------------------------------
    // Commit phase
    // -----------------------------------------------------------------------

    /// Submit a SHA-256 commitment `hash(secret)`.
    pub fn commit(env: Env, participant: Address, commitment: BytesN<32>) -> Result<(), Error> {
        participant.require_auth();

        let phase: Phase = env
            .storage()
            .instance()
            .get(&DataKey::Phase)
            .unwrap_or(Phase::Commit);
        if phase != Phase::Commit {
            return Err(Error::WrongPhase);
        }

        let round: u32 = env
            .storage()
            .instance()
            .get(&DataKey::Round)
            .unwrap_or(1);
        let key = DataKey::Commitment(round, participant.clone());
        if env.storage().persistent().has(&key) {
            return Err(Error::AlreadyCommitted);
        }

        env.storage().persistent().set(&key, &commitment);

        let mut participants: Vec<Address> = env
            .storage()
            .instance()
            .get(&DataKey::Participants)
            .unwrap_or_else(|| Vec::new(&env));
        participants.push_back(participant);
        env.storage()
            .instance()
            .set(&DataKey::Participants, &participants);

        Ok(())
    }

    // -----------------------------------------------------------------------
    // Reveal phase
    // -----------------------------------------------------------------------

    /// Reveal the secret that was committed. Returns error if hash does not match.
    pub fn reveal(env: Env, participant: Address, secret: BytesN<32>) -> Result<(), Error> {
        participant.require_auth();

        let phase: Phase = env
            .storage()
            .instance()
            .get(&DataKey::Phase)
            .unwrap_or(Phase::Commit);
        if phase != Phase::Reveal {
            return Err(Error::WrongPhase);
        }

        let round: u32 = env
            .storage()
            .instance()
            .get(&DataKey::Round)
            .unwrap_or(1);
        let commit_key = DataKey::Commitment(round, participant.clone());
        if !env.storage().persistent().has(&commit_key) {
            return Err(Error::NotCommitted);
        }

        let reveal_key = DataKey::Reveal(round, participant.clone());
        if env.storage().persistent().has(&reveal_key) {
            return Err(Error::AlreadyRevealed);
        }

        let stored: BytesN<32> = env.storage().persistent().get(&commit_key).unwrap();
        let actual: BytesN<32> = env.crypto().sha256(&secret.clone().into()).into();
        if stored != actual {
            return Err(Error::CommitMismatch);
        }

        env.storage().persistent().set(&reveal_key, &secret);
        Ok(())
    }

    // -----------------------------------------------------------------------
    // Winner selection
    // -----------------------------------------------------------------------

    /// Derive a deterministic winner from all revealed secrets.
    ///
    /// Combined entropy = sha256(secret_1 || secret_2 || ... || secret_n).
    /// Winner index = last_byte(hash) % n_reveals.
    pub fn pick_winner(env: Env) -> Result<Address, Error> {
        let phase: Phase = env
            .storage()
            .instance()
            .get(&DataKey::Phase)
            .unwrap_or(Phase::Commit);
        if phase != Phase::Reveal {
            return Err(Error::WrongPhase);
        }

        let round: u32 = env
            .storage()
            .instance()
            .get(&DataKey::Round)
            .unwrap_or(1);

        let participants: Vec<Address> = env
            .storage()
            .instance()
            .get(&DataKey::Participants)
            .unwrap_or_else(|| Vec::new(&env));

        let mut revealed: Vec<Address> = Vec::new(&env);
        for p in participants.iter() {
            if env
                .storage()
                .persistent()
                .has(&DataKey::Reveal(round, p.clone()))
            {
                revealed.push_back(p);
            }
        }

        if revealed.is_empty() {
            return Err(Error::NoReveals);
        }

        let mut combined = Bytes::new(&env);
        for p in revealed.iter() {
            let secret: BytesN<32> = env
                .storage()
                .persistent()
                .get(&DataKey::Reveal(round, p.clone()))
                .unwrap();
            combined.append(&secret.into());
        }

        let hash: BytesN<32> = env.crypto().sha256(&combined).into();
        let n = revealed.len();
        let idx = (hash.get(31).unwrap() as u32) % n;
        let winner = revealed.get(idx).unwrap();

        env.storage()
            .instance()
            .set(&DataKey::Phase, &Phase::Done);
        env.storage()
            .instance()
            .set(&DataKey::Winner, &winner.clone());

        Ok(winner)
    }

    /// Return the stored winner (only valid after `pick_winner`).
    pub fn get_winner(env: Env) -> Option<Address> {
        env.storage().instance().get(&DataKey::Winner)
    }

    // -----------------------------------------------------------------------
    // PRNG simulation helper
    // -----------------------------------------------------------------------

    /// Demonstrate `env.prng()` for low-stakes, non-adversarial use cases.
    ///
    /// # WARNING
    /// `env.prng()` is seeded from ledger-level entropy that **validators can
    /// observe and influence**. It MUST NOT be used for any outcome where a
    /// financial reward depends on the result (lotteries, auctions, token
    /// distributions, etc.). Use a commit-reveal scheme or a VRF oracle for
    /// those cases. This helper exists solely to show the API surface.
    pub fn prng_demo(env: Env, upper_bound: u64) -> u64 {
        env.prng().gen_range(0_u64..upper_bound)
    }

    /// Shuffle a small list using `env.prng()`.
    ///
    /// Same warning as `prng_demo`: suitable only for non-adversarial contexts.
    pub fn prng_shuffle(env: Env, mut items: Vec<u64>) -> Vec<u64> {
        env.prng().shuffle(&mut items);
        items
    }

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------

    pub fn current_phase(env: Env) -> Symbol {
        let phase: Phase = env
            .storage()
            .instance()
            .get(&DataKey::Phase)
            .unwrap_or(Phase::Commit);
        match phase {
            Phase::Commit => symbol_short!("commit"),
            Phase::Reveal => symbol_short!("reveal"),
            Phase::Done => symbol_short!("done"),
        }
    }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{
        testutils::{Address as _, MockAuth, MockAuthInvoke},
        Address, Bytes, BytesN, Env, IntoVal,
    };

    fn setup() -> (Env, Address, RaffleClient<'static>) {
        let env = Env::default();
        let id = env.register(Raffle, ());
        let client = RaffleClient::new(&env, &id);
        client.init();
        (env, id, client)
    }

    fn make_commitment(env: &Env, secret: &BytesN<32>) -> BytesN<32> {
        let b: Bytes = secret.clone().into();
        env.crypto().sha256(&b).into()
    }

    fn do_commit(
        env: &Env,
        client: &RaffleClient,
        contract_id: &Address,
        participant: &Address,
        commitment: &BytesN<32>,
    ) {
        env.mock_auths(&[MockAuth {
            address: participant,
            invoke: &MockAuthInvoke {
                contract: contract_id,
                fn_name: "commit",
                args: (participant.clone(), commitment.clone()).into_val(env),
                sub_invokes: &[],
            },
        }]);
        client.commit(participant, commitment);
    }

    fn do_reveal(
        env: &Env,
        client: &RaffleClient,
        contract_id: &Address,
        participant: &Address,
        secret: &BytesN<32>,
    ) {
        env.mock_auths(&[MockAuth {
            address: participant,
            invoke: &MockAuthInvoke {
                contract: contract_id,
                fn_name: "reveal",
                args: (participant.clone(), secret.clone()).into_val(env),
                sub_invokes: &[],
            },
        }]);
        client.reveal(participant, secret);
    }

    // -----------------------------------------------------------------------
    // Test 1: Happy-path single participant commit -> reveal -> winner
    // -----------------------------------------------------------------------
    #[test]
    fn test_single_participant_happy_path() {
        let (env, id, client) = setup();
        let alice = Address::generate(&env);
        let secret = BytesN::from_array(&env, &[1u8; 32]);
        let commitment = make_commitment(&env, &secret);

        do_commit(&env, &client, &id, &alice, &commitment);
        client.open_reveal();
        do_reveal(&env, &client, &id, &alice, &secret);

        let winner = client.pick_winner();
        assert_eq!(winner, alice);
        assert_eq!(client.get_winner().unwrap(), alice);
    }

    // -----------------------------------------------------------------------
    // Test 2: Happy-path multi-participant — winner is deterministic
    // -----------------------------------------------------------------------
    #[test]
    fn test_multi_participant_determinism() {
        let (env, id, client) = setup();
        let alice = Address::generate(&env);
        let bob = Address::generate(&env);

        let secret_a = BytesN::from_array(&env, &[0xAAu8; 32]);
        let secret_b = BytesN::from_array(&env, &[0xBBu8; 32]);

        do_commit(&env, &client, &id, &alice, &make_commitment(&env, &secret_a));
        do_commit(&env, &client, &id, &bob, &make_commitment(&env, &secret_b));
        client.open_reveal();
        do_reveal(&env, &client, &id, &alice, &secret_a);
        do_reveal(&env, &client, &id, &bob, &secret_b);

        let winner1 = client.pick_winner();

        // Re-run with identical secrets in a fresh round -> same winner.
        client.init();
        do_commit(&env, &client, &id, &alice, &make_commitment(&env, &secret_a));
        do_commit(&env, &client, &id, &bob, &make_commitment(&env, &secret_b));
        client.open_reveal();
        do_reveal(&env, &client, &id, &alice, &secret_a);
        do_reveal(&env, &client, &id, &bob, &secret_b);
        let winner2 = client.pick_winner();

        assert_eq!(winner1, winner2, "winner must be deterministic for fixed reveals");
    }

    // -----------------------------------------------------------------------
    // Test 3: Mismatched reveal hash is rejected
    // -----------------------------------------------------------------------
    #[test]
    fn test_mismatched_reveal_rejected() {
        let (env, id, client) = setup();
        let alice = Address::generate(&env);
        let secret = BytesN::from_array(&env, &[0x01u8; 32]);
        let wrong_secret = BytesN::from_array(&env, &[0x02u8; 32]);
        let commitment = make_commitment(&env, &secret);

        do_commit(&env, &client, &id, &alice, &commitment);
        client.open_reveal();

        env.mock_auths(&[MockAuth {
            address: &alice,
            invoke: &MockAuthInvoke {
                contract: &id,
                fn_name: "reveal",
                args: (alice.clone(), wrong_secret.clone()).into_val(&env),
                sub_invokes: &[],
            },
        }]);
        let result = client.try_reveal(&alice, &wrong_secret);
        assert_eq!(result, Err(Ok(Error::CommitMismatch)));
    }

    // -----------------------------------------------------------------------
    // Test 4: Reveal without prior commit is rejected
    // -----------------------------------------------------------------------
    #[test]
    fn test_reveal_without_commit_rejected() {
        let (env, id, client) = setup();
        let alice = Address::generate(&env);
        let secret = BytesN::from_array(&env, &[0x01u8; 32]);

        client.open_reveal();

        env.mock_auths(&[MockAuth {
            address: &alice,
            invoke: &MockAuthInvoke {
                contract: &id,
                fn_name: "reveal",
                args: (alice.clone(), secret.clone()).into_val(&env),
                sub_invokes: &[],
            },
        }]);
        let result = client.try_reveal(&alice, &secret);
        assert_eq!(result, Err(Ok(Error::NotCommitted)));
    }

    // -----------------------------------------------------------------------
    // Test 5: pick_winner with no reveals returns NoReveals error
    // -----------------------------------------------------------------------
    #[test]
    fn test_pick_winner_no_reveals() {
        let (env, id, client) = setup();
        let alice = Address::generate(&env);
        let secret = BytesN::from_array(&env, &[0x01u8; 32]);
        let commitment = make_commitment(&env, &secret);

        do_commit(&env, &client, &id, &alice, &commitment);
        client.open_reveal();
        // Alice does NOT reveal.

        let result = client.try_pick_winner();
        assert_eq!(result, Err(Ok(Error::NoReveals)));
    }

    // -----------------------------------------------------------------------
    // Test 6: Duplicate commit is rejected
    // -----------------------------------------------------------------------
    #[test]
    fn test_duplicate_commit_rejected() {
        let (env, id, client) = setup();
        let alice = Address::generate(&env);
        let secret = BytesN::from_array(&env, &[0x01u8; 32]);
        let commitment = make_commitment(&env, &secret);

        do_commit(&env, &client, &id, &alice, &commitment);

        env.mock_auths(&[MockAuth {
            address: &alice,
            invoke: &MockAuthInvoke {
                contract: &id,
                fn_name: "commit",
                args: (alice.clone(), commitment.clone()).into_val(&env),
                sub_invokes: &[],
            },
        }]);
        let result = client.try_commit(&alice, &commitment);
        assert_eq!(result, Err(Ok(Error::AlreadyCommitted)));
    }

    // -----------------------------------------------------------------------
    // Test 7: prng_demo returns value within [0, upper_bound)
    // -----------------------------------------------------------------------
    #[test]
    fn test_prng_demo_within_bounds() {
        let (_env, _, client) = setup();
        let upper = 100u64;
        let val = client.prng_demo(&upper);
        assert!(val < upper, "prng_demo must return a value < upper_bound");
    }

    // -----------------------------------------------------------------------
    // Test 8: prng_shuffle preserves all elements
    // -----------------------------------------------------------------------
    #[test]
    fn test_prng_shuffle_preserves_elements() {
        let (env, _, client) = setup();
        let mut items = Vec::new(&env);
        items.push_back(1u64);
        items.push_back(2u64);
        items.push_back(3u64);
        items.push_back(4u64);

        let shuffled = client.prng_shuffle(&items);
        assert_eq!(shuffled.len(), 4);
        for v in [1u64, 2, 3, 4] {
            assert!(shuffled.contains(&v), "element {v} missing after shuffle");
        }
    }

    // -----------------------------------------------------------------------
    // Test 9: commit in wrong phase (Reveal) is rejected
    // -----------------------------------------------------------------------
    #[test]
    fn test_commit_in_reveal_phase_rejected() {
        let (env, id, client) = setup();
        let alice = Address::generate(&env);
        let secret = BytesN::from_array(&env, &[0x01u8; 32]);
        let commitment = make_commitment(&env, &secret);

        client.open_reveal();

        env.mock_auths(&[MockAuth {
            address: &alice,
            invoke: &MockAuthInvoke {
                contract: &id,
                fn_name: "commit",
                args: (alice.clone(), commitment.clone()).into_val(&env),
                sub_invokes: &[],
            },
        }]);
        let result = client.try_commit(&alice, &commitment);
        assert_eq!(result, Err(Ok(Error::WrongPhase)));
    }
}
