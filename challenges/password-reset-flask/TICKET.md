# TICKET AUTH-517 — password reset is broken (P1)
Make the failing tests pass without editing tests. README is the contract.
- Users never receive a reset code.
- Codes from yesterday still work.
- Reset says success but the new password doesn't work.
- Users who type their email with capitals can't finish the reset.
- Security: a leaked code can be used again.
- Security: codes can be brute-forced.
