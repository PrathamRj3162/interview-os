import java.math.BigDecimal;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;

class WalletService {
    static final BigDecimal MAX = new BigDecimal("1000000.00");
    private final AccountRepository repo;
    private final Map<String, Map<String, Object>> idempotent = new HashMap<>();
    private final Map<String, String> idempotentPayload = new HashMap<>();
    private long nextTransfer = 1;

    WalletService(AccountRepository repo) { this.repo = repo; }

    Account create(String owner, BigDecimal initial) {
        return repo.save(new Account(repo.nextId(), owner, initial));
    }

    /** Raw lookup, may return null. Prefer get(). */
    Account find(Long id) { return repo.findById(id); }

    Account get(Long id) {
        Account a = repo.findById(id);
        if (a == null) throw new ApiException(404, "account not found");
        return a;
    }

    /** All-or-nothing: validate everything first, then move money. One lock for the whole wallet keeps it simple and safe. */
    synchronized Map<String, Object> transfer(Long fromId, Long toId, BigDecimal amount, String key) {
        String payload = fromId + "|" + toId + "|" + amount.stripTrailingZeros().toPlainString();
        if (key != null) {
            Map<String, Object> previous = idempotent.get(key);
            if (previous != null) {
                if (!idempotentPayload.get(key).equals(payload)) throw new ApiException(422, "idempotency key reused with a different request");
                return previous;
            }
        }
        if (fromId.equals(toId)) throw new ApiException(400, "cannot transfer to the same account");
        Account from = get(fromId);
        Account to = get(toId);
        if (from.balance.compareTo(amount) < 0) throw new ApiException(409, "insufficient balance");
        from.balance = from.balance.subtract(amount);
        to.balance = to.balance.add(amount);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("transferId", nextTransfer++);
        result.put("from", from.toMap()); result.put("to", to.toMap());
        if (key != null) { idempotent.put(key, result); idempotentPayload.put(key, payload); }
        return result;
    }
}
