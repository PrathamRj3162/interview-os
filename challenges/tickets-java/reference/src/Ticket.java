import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

class Ticket {
    final long id;
    final String ownerId;
    final String subject;
    String status = "OPEN";
    String assigneeId;
    final List<Map<String, Object>> replies = new ArrayList<>();

    Ticket(long id, String ownerId, String subject) { this.id = id; this.ownerId = ownerId; this.subject = subject; }

    synchronized Map<String, Object> toMap() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id); m.put("ownerId", ownerId); m.put("subject", subject); m.put("status", status);
        m.put("assigneeId", assigneeId);
        synchronized (replies) { m.put("replies", List.copyOf(replies)); }
        return m;
    }
}
