package io.github.schmittsteven.germanjobradar.facts;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.jobs.ContractType;
import io.github.schmittsteven.germanjobradar.jobs.JobPosting;
import io.github.schmittsteven.germanjobradar.jobs.Salary;
import io.github.schmittsteven.germanjobradar.jobs.SourceFacts;
import io.github.schmittsteven.germanjobradar.relevance.PostingLevel;

/** Finds the facts of one posting, from the source's fields and the text. Doesn't know the profile. */
public final class PostingFacts {

    private PostingFacts() {
    }

    /** In display order, empty if the posting says nothing. */
    public static List<PostingFact> of(JobPosting posting) {
        SourceFacts fields = posting.sourceFacts();
        String title = posting.title() == null ? "" : posting.title();
        List<Statement> statements = posting.description() == null ? List.of() : PostingText.statements(posting.description());
        Optional<String> welcome = BeginnerWelcome.findIn(title, statements);
        boolean isWelcoming = welcome.isPresent() || fields.isCareerChangerWelcome();
        boolean isJunior = PostingLevel.isJunior(title);
        // Where beginners are welcome, experience is only a plus unless the posting states how long
        Optional<RequiredExperience> experience = RequiredExperience.findIn(statements)
                .filter(found -> !isWelcoming || found.outweighsWelcome())
                .filter(found -> !isJunior || found.outweighsJunior());
        Optional<String> beginnerEvidence = isWelcoming ? welcome
                : BeginnerWelcome.findNotNeededIn(statements).or(() -> isJunior ? Optional.of(title) : Optional.empty());
        boolean isBeginnerFriendly = isWelcoming || beginnerEvidence.isPresent();

        List<PostingFact> facts = new ArrayList<>();
        fields.workingTimes().stream().sorted().forEach(time -> facts.add(PostingFact.ofField(FactType.WORKING_TIME, time)));
        if (isBeginnerFriendly && experience.isEmpty() && !isAlwaysForBeginners(fields, title) && !PostingLevel.isAboveJunior(title)) {
            facts.add(PostingFact.ofText(FactType.BEGINNER_FRIENDLY, null, null, beginnerEvidence.orElse(null)));
        }
        experience.ifPresent(found -> facts.add(
                PostingFact.ofText(FactType.EXPERIENCE, found.needed(), found.years(), found.evidence())));
        if (isPlausible(fields.salary())) {
            Salary salary = fields.salary();
            facts.add(PostingFact.ofField(FactType.SALARY, salary.period(), salary.from(), salary.to()));
        }
        homeOffice(fields, statements).ifPresent(facts::add);
        if (fields.contractType() != null) {
            boolean hasMonths = fields.contractType() == ContractType.FIXED_TERM && fields.contractMonths() != null;
            facts.add(PostingFact.ofField(FactType.CONTRACT, fields.contractType(),
                    hasMonths ? fields.contractMonths().doubleValue() : null, null));
        }
        return List.copyOf(facts);
    }

    // Every Ausbildung and Praktikum is for beginners, so the fact would say nothing
    private static boolean isAlwaysForBeginners(SourceFacts fields, String title) {
        List<JobKindTag> tags = JobKindTag.of(fields.jobKind(), title);
        return tags.contains(JobKindTag.APPRENTICESHIP) || tags.contains(JobKindTag.INTERNSHIP);
    }

    // The field wins unless the text offers more. If both say the same, the text adds the sentence.
    private static Optional<PostingFact> homeOffice(SourceFacts fields, List<Statement> statements) {
        HomeOffice field = homeOfficeField(fields);
        return HomeOfficeOffer.findIn(statements)
                .filter(text -> field == null || text.homeOffice().compareTo(field) >= 0)
                .map(text -> PostingFact.ofText(FactType.HOME_OFFICE, text.homeOffice(), null, text.evidence()))
                .or(() -> Optional.ofNullable(field).map(found -> PostingFact.ofField(FactType.HOME_OFFICE, found)));
    }

    private static @Nullable HomeOffice homeOfficeField(SourceFacts fields) {
        int percent = fields.homeOfficePercent() == null ? 0 : fields.homeOfficePercent();
        if (percent >= 100) {
            return HomeOffice.FULL;
        }
        return percent > 0 || fields.isHomeOfficePossible() ? HomeOffice.POSSIBLE : null;
    }

    // Sources send 0.01 € per hour and 480,000 € per year. Such a salary is skipped, not corrected.
    private static boolean isPlausible(@Nullable Salary salary) {
        if (salary == null) {
            return false;
        }
        double min = switch (salary.period()) {
            case YEAR -> 6_000;
            case MONTH -> 300;
            case HOUR -> 10;
        };
        double max = switch (salary.period()) {
            case YEAR -> 300_000;
            case MONTH -> 3_000;
            case HOUR -> 200;
        };
        double to = salary.to() == null ? salary.from() : salary.to();
        return salary.from() >= min && to <= max && salary.from() <= to;
    }
}
