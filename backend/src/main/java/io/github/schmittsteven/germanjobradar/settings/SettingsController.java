package io.github.schmittsteven.germanjobradar.settings;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

@RestController
public class SettingsController {

    private final SettingsRepository repository;

    public SettingsController(SettingsRepository repository) {
        this.repository = repository;
    }

    @GetMapping("/api/settings")
    public Settings get() {
        return repository.get();
    }

    @PutMapping("/api/settings")
    public Settings save(@Valid @RequestBody SettingsRequest request) {
        Settings settings = request.toSettings();
        repository.save(settings);
        return settings;
    }
}
