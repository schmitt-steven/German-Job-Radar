package io.github.schmittsteven.germanjobradar.runs;

import java.util.List;

/** What a run searched for, copied from the profile when it starts. */
public record RunSearch(List<String> searchTerms, String locationPlz, String locationName, int searchRadius) {

    public RunSearch {
        searchTerms = List.copyOf(searchTerms);
    }
}
