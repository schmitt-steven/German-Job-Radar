package io.github.schmittsteven.germanjobradar.places;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class GeoPointTest {

    @Test
    void measuresTheStraightLineDistanceInWholeKm() {
        GeoPoint berlin = new GeoPoint(52.52, 13.405);
        GeoPoint muenchen = new GeoPoint(48.1351, 11.582);

        assertThat(berlin.distanceKmTo(muenchen)).isEqualTo(504);
        assertThat(muenchen.distanceKmTo(berlin)).isEqualTo(504);
        assertThat(berlin.distanceKmTo(berlin)).isZero();
    }
}
