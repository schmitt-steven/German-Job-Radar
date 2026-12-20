package io.github.schmittsteven.germanjobradar.settings;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import io.github.schmittsteven.germanjobradar.web.ApiExceptionHandler;

class SettingsControllerTest {

    private final SettingsRepository repository = mock(SettingsRepository.class);

    private final MockMvc mvc = MockMvcBuilders.standaloneSetup(new SettingsController(repository))
            .setControllerAdvice(new ApiExceptionHandler())
            .build();

    @Test
    void getReturnsTheStoredSettings() throws Exception {
        when(repository.get()).thenReturn(new Settings(110));

        mvc.perform(get("/api/settings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.zoomLevel").value(110));
    }

    @Test
    void putSavesTheZoom() throws Exception {
        mvc.perform(put("/api/settings").contentType(MediaType.APPLICATION_JSON).content("{\"zoomLevel\": 150}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.zoomLevel").value(150));

        verify(repository).save(new Settings(150));
    }

    @ParameterizedTest
    @ValueSource(strings = { "40", "210", "115", "null" })
    void putRejectsAZoomOutsideTheSteps(String zoomLevel) throws Exception {
        mvc.perform(put("/api/settings").contentType(MediaType.APPLICATION_JSON).content("{\"zoomLevel\": " + zoomLevel + "}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));

        verify(repository, never()).save(any());
    }
}
