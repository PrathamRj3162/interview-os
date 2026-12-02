# TICKET WAL-908 — P1 after release 4.2
Do not edit tests. README is the contract.
- Looking up a missing account crashes (500).
- Customers with newer accounts can send money to themselves.
- A transfer of 0.00 goes through.
- Users can't empty their wallet; transferring the exact balance fails.
- Network retries charge the customer twice.
- Money disappears when the destination account id is wrong.
