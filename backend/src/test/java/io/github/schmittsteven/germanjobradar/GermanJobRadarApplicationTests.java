package io.github.schmittsteven.germanjobradar;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.env.Environment;

import io.github.schmittsteven.germanjobradar.job_sources.ArbeitsagenturSource;
import io.github.schmittsteven.germanjobradar.job_sources.JobSource;
import io.github.schmittsteven.germanjobradar.jobs.JobView;
import io.github.schmittsteven.germanjobradar.status.StatusResponse;
import io.github.schmittsteven.germanjobradar.status.StatusService;

@SpringBootTest
class GermanJobRadarApplicationTests {

	// A system property, since the data folder is resolved before @DynamicPropertySource values exist
	private static final Path dataDir = createDataDir();

	private static Path createDataDir() {
		try {
			Path dir = Files.createTempDirectory("jobradar-test");
			System.setProperty("jobradar.data-dir", dir.toString().replace('\\', '/'));
			return dir;
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	@AfterAll
	static void clearDataDir() {
		System.clearProperty("jobradar.data-dir");
	}

	@Autowired
	private Environment environment;

	@Autowired
	private List<JobSource> sources;

	@Autowired
	private StatusService statusService;

	@Test
	void contextLoads() {
	}

	@Test
	void theDatabaseLivesInTheTempFolderAndNothingIsLoggedToAFile() {
		String dir = dataDir.toString().replace('\\', '/');
		assertThat(environment.getProperty("spring.datasource.url")).startsWith("jdbc:sqlite:" + dir + "/");
		assertThat(dataDir.resolve("jobradar.db")).exists();
		assertThat(environment.getProperty("logging.file.name")).isEmpty();
	}

	@Test
	void statusCanBeReadInsideItsReadOnlyTransaction() {
		StatusResponse status = statusService.getStatus();

		assertThat(status.counts()).containsKeys(JobView.ALL, JobView.NEW, JobView.OFFLINE);
	}

	@Test
	void arbeitsagenturIsARegisteredSource() {
		assertThat(sources).anyMatch(source -> source instanceof ArbeitsagenturSource);
	}

}
