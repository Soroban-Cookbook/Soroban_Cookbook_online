// SPDX-License-Identifier: MIT

#![cfg(test)]

extern crate std;

/// A compact bitmap-based airdrop allowlist tracker.
///
/// Each bit position corresponds to a claimer's sequential index (0, 1, 2, ...).
/// A bit set to 1 means that index has already claimed the airdrop.
///
/// This is a pure-data struct for demonstration purposes - actual contract
/// integration would use Soroban's persistent storage via `env.storage()`.
#[derive(Clone, Debug)]
pub struct AirdropBitmap {
    // Bitmap stored as a bitfield in a Vec<u8>.
    // Each bit position corresponds to a claimer's sequential index.
    claims: Vec<u8>,
}

impl AirdropBitmap {
    /// Creates a new bitmap with enough bits for `max_claimers` claimers.
    pub fn new(max_claimers: u32) -> Self {
        let bytes_needed = max_claimers.div_ceil(8) as usize;
        AirdropBitmap {
            claims: vec![0u8; bytes_needed],
        }
    }

    /// Claim an airdrop at the given bit index. Panics if already claimed.
    ///
    /// # Parameters
    /// - `claimer_index`: The sequential index of this claimer (0, 1, 2, ...)
    pub fn claim(&mut self, claimer_index: u32) {
        let byte_index = claimer_index / 8;
        let bit_offset = claimer_index % 8;

        // Extend bitmap if needed
        if byte_index as usize >= self.claims.len() {
            self.claims.resize(byte_index as usize + 1, 0u8);
        }

        // Check if already claimed
        let byte = self.claims[byte_index as usize];
        if (byte & (1u8 << bit_offset)) != 0 {
            panic!("Airdrop already claimed by index {claimer_index}");
        }

        // Set the bit
        self.claims[byte_index as usize] = byte | (1u8 << bit_offset);
    }

    /// Check if the claimer at the given index has already claimed
    pub fn has_claimed(&self, claimer_index: u32) -> bool {
        let byte_index = claimer_index / 8;
        let bit_offset = claimer_index % 8;

        if byte_index as usize >= self.claims.len() {
            return false;
        }

        let byte = self.claims[byte_index as usize];
        (byte & (1u8 << bit_offset)) != 0
    }
}

#[test]
fn test_claim_basic() {
    let mut bitmap = AirdropBitmap::new(100);

    // Alice claims at index 0 - should succeed
    bitmap.claim(0);
    assert!(bitmap.has_claimed(0));

    // Bob claims at index 1 - should succeed
    bitmap.claim(1);
    assert!(bitmap.has_claimed(1));

    // Carol claims at index 2 - should succeed
    bitmap.claim(2);
    assert!(bitmap.has_claimed(2));
}

#[test]
fn test_multiple_claimants() {
    let mut bitmap = AirdropBitmap::new(50);

    // 10 addresses claim at indices 0-9
    for i in 0..10 {
        bitmap.claim(i);
    }

    // All should have claimed
    for i in 0..10 {
        assert!(bitmap.has_claimed(i));
    }
}

#[test]
#[should_panic(expected = "Airdrop already claimed by index 0")]
fn test_double_claim_panics() {
    let mut bitmap = AirdropBitmap::new(10);

    // Alice claims at index 0
    bitmap.claim(0);

    // Second claim at same index - will panic (expected)
    bitmap.claim(0);
}

// Proves the first and last index of the declared range work without touching their neighbours.
#[test]
fn test_first_and_last_index_are_claimable() {
    let mut bitmap = AirdropBitmap::new(100);

    bitmap.claim(0);
    bitmap.claim(99);

    assert!(bitmap.has_claimed(0));
    assert!(bitmap.has_claimed(99));
    assert!(!bitmap.has_claimed(1));
    assert!(!bitmap.has_claimed(98));
}

// Proves indexes 7 and 8 land in different bytes: the last bit of byte 0 and the first of byte 1.
#[test]
fn test_claims_across_a_byte_boundary() {
    let mut bitmap = AirdropBitmap::new(16);

    bitmap.claim(7);
    assert!(!bitmap.has_claimed(8));

    bitmap.claim(8);
    assert_eq!(bitmap.claims, [0b1000_0000, 0b0000_0001]);
}

// Proves the allocation rounds up to whole bytes, so a partial byte still gets storage.
#[test]
fn test_allocation_rounds_up_to_whole_bytes() {
    assert_eq!(AirdropBitmap::new(0).claims.len(), 0);
    assert_eq!(AirdropBitmap::new(1).claims.len(), 1);
    assert_eq!(AirdropBitmap::new(8).claims.len(), 1);
    assert_eq!(AirdropBitmap::new(9).claims.len(), 2);
}

// Proves `max_claimers` is a size hint, not a limit: a larger index grows the bitmap.
#[test]
fn test_claim_past_capacity_grows_bitmap() {
    let mut bitmap = AirdropBitmap::new(8);
    bitmap.claim(3);

    bitmap.claim(20);

    assert_eq!(bitmap.claims.len(), 3);
    assert!(bitmap.has_claimed(20));
    // The earlier claim survives the resize, and the new bytes start unclaimed.
    assert!(bitmap.has_claimed(3));
    assert!(!bitmap.has_claimed(19));
}

// Proves reading an index past the end reports "not claimed" and allocates nothing.
#[test]
fn test_has_claimed_out_of_range_is_false() {
    let bitmap = AirdropBitmap::new(8);

    assert!(!bitmap.has_claimed(8));
    assert!(!bitmap.has_claimed(u32::MAX));
    assert_eq!(bitmap.claims.len(), 1);
}

// Proves a rejected duplicate claim names the index and leaves every other bit unchanged.
#[test]
fn test_rejected_duplicate_leaves_bitmap_unchanged() {
    let mut bitmap = AirdropBitmap::new(16);
    bitmap.claim(5);
    bitmap.claim(15);
    let before = bitmap.clone();

    let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| bitmap.claim(15)));

    let payload = result.unwrap_err();
    assert_eq!(
        payload.downcast_ref::<String>().map(String::as_str),
        Some("Airdrop already claimed by index 15")
    );
    assert_eq!(bitmap.claims, before.claims);
}
