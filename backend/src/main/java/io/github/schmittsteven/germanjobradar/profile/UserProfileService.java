package io.github.schmittsteven.germanjobradar.profile;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import io.github.schmittsteven.germanjobradar.relevance.RelevanceInputs;
import io.github.schmittsteven.germanjobradar.relevance.RelevanceUpdater;

@Service
public class UserProfileService {

    private final UserProfileRepository repository;
    private final RelevanceUpdater relevanceUpdater;

    public UserProfileService(UserProfileRepository repository, RelevanceUpdater relevanceUpdater) {
        this.repository = repository;
        this.relevanceUpdater = relevanceUpdater;
    }

    public UserProfile get() {
        return repository.get();
    }

    /** Replaces the stored profile, counts the versions up only for real changes. */
    @Transactional
    public UserProfile save(UserProfile profile) {
        UserProfile stored = repository.get();
        profile.advanceVersionsFrom(stored);
        repository.save(profile);
        if (!RelevanceInputs.of(profile).equals(RelevanceInputs.of(stored))) {
            relevanceUpdater.updateAll();
        }
        return profile;
    }
}
