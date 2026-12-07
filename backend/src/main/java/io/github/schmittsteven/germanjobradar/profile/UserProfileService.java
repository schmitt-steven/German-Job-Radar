package io.github.schmittsteven.germanjobradar.profile;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserProfileService {

    private final UserProfileRepository repository;

    public UserProfileService(UserProfileRepository repository) {
        this.repository = repository;
    }

    public UserProfile get() {
        return repository.get();
    }

    /** Replaces stored profile, incease version only for real changes. */
    @Transactional
    public UserProfile save(UserProfile profile) {
        profile.advanceVersionsFrom(repository.get());
        repository.save(profile);
        return profile;
    }
}
