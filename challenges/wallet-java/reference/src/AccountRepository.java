import java.util.HashMap;
import java.util.Map;

/** In-memory "JPA repository". Ids start at 1 and are never reused. */
class AccountRepository {
    private final Map<Long, Account> rows = new HashMap<>();
    private long next = 1;

    synchronized Account save(Account a) { rows.put(a.id, a); return a; }
    synchronized Long nextId() { return next++; }
    synchronized Account findById(Long id) { return rows.get(id); }
}
