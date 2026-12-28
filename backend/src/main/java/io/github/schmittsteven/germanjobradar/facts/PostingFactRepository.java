package io.github.schmittsteven.germanjobradar.facts;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** The stored facts, always in display order. */
@Repository
public class PostingFactRepository {

    private final JdbcClient jdbc;

    public PostingFactRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** By posting id, without the postings that have none. */
    public Map<Long, List<PostingFact>> findAll() {
        Map<Long, List<PostingFact>> facts = new HashMap<>();
        jdbc.sql("SELECT * FROM posting_fact ORDER BY posting_id, position").query(collectInto(facts));
        return facts;
    }

    /** As {@link #findAll()}, only for the given postings. */
    public Map<Long, List<PostingFact>> findByPostingIds(Collection<Long> postingIds) {
        Map<Long, List<PostingFact>> facts = new HashMap<>();
        if (!postingIds.isEmpty()) {
            jdbc.sql("SELECT * FROM posting_fact WHERE posting_id IN (:postingIds) ORDER BY posting_id, position")
                    .param("postingIds", postingIds)
                    .query(collectInto(facts));
        }
        return facts;
    }

    @Transactional
    public void replace(long postingId, List<PostingFact> facts) {
        jdbc.sql("DELETE FROM posting_fact WHERE posting_id = :postingId").param("postingId", postingId).update();
        for (int position = 0; position < facts.size(); position++) {
            PostingFact fact = facts.get(position);
            jdbc.sql("""
                    INSERT INTO posting_fact (posting_id, position, type, value, amount, amount_to, evidence)
                    VALUES (:postingId, :position, :type, :value, :amount, :amountTo, :evidence)""")
                    .param("postingId", postingId)
                    .param("position", position)
                    .param("type", fact.type().name())
                    .param("value", fact.value())
                    .param("amount", fact.amount())
                    .param("amountTo", fact.amountTo())
                    .param("evidence", fact.evidence())
                    .update();
        }
    }

    private static RowCallbackHandler collectInto(Map<Long, List<PostingFact>> facts) {
        return rs -> facts.computeIfAbsent(rs.getLong("posting_id"), id -> new ArrayList<>()).add(new PostingFact(
                FactType.valueOf(rs.getString("type")), rs.getString("value"), toDouble(rs, "amount"),
                toDouble(rs, "amount_to"), rs.getString("evidence")));
    }

    private static @Nullable Double toDouble(ResultSet rs, String column) throws SQLException {
        double number = rs.getDouble(column);
        return rs.wasNull() ? null : number;
    }
}
