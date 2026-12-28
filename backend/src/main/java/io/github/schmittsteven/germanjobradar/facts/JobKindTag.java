package io.github.schmittsteven.germanjobradar.facts;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.jobs.JobKind;

/** The tags beside a job's title. The source's field can't tell a Praktikum from a Werkstudent job, the title does. */
public enum JobKindTag {
    APPRENTICESHIP, INTERNSHIP, WORKING_STUDENT, SELF_EMPLOYED;

    private static final Pattern APPRENTICESHIP_TITLE = GermanPattern.of("^\\W*(ausbildung|auszubildende|azubi)");
    private static final Pattern INTERNSHIP_TITLE = GermanPattern.of("praktik(um|ant)|praxissemester|\\binternship\\b");
    private static final Pattern WORKING_STUDENT_TITLE = GermanPattern.of("werks?student|\\bworking student\\b");

    /** Empty for a normal job, two only for "Praktikum / Werkstudent". */
    public static List<JobKindTag> of(@Nullable JobKind kind, @Nullable String title) {
        String text = title == null ? "" : title;
        if (kind == JobKind.SELF_EMPLOYED) {
            return List.of(SELF_EMPLOYED);
        }
        if (kind == JobKind.APPRENTICESHIP || APPRENTICESHIP_TITLE.matcher(text).find()) {
            return List.of(APPRENTICESHIP);
        }
        List<JobKindTag> tags = new ArrayList<>();
        if (kind == JobKind.INTERNSHIP_OR_TRAINEE && INTERNSHIP_TITLE.matcher(text).find()) {
            tags.add(INTERNSHIP);
        }
        if (WORKING_STUDENT_TITLE.matcher(text).find()) {
            tags.add(WORKING_STUDENT);
        }
        return List.copyOf(tags);
    }
}
