import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** In-memory "JPA repository". Ids start at 1 and are never reused. */
class TicketRepository {
    private final Map<Long, Ticket> rows = new TreeMap<>();
    private long next = 1;

    synchronized long nextId() { return next++; }
    synchronized Ticket save(Ticket t) { rows.put(t.id, t); return t; }
    synchronized Ticket findById(long id) { return rows.get(id); }
    synchronized List<Ticket> findAll() { return new ArrayList<>(rows.values()); }
}
