package io.github.schmittsteven.germanjobradar.facts;

/** One sentence or bullet of a description, without its markup, and the heading above it ("" without one). */
record Statement(String text, String heading, boolean isBullet) {
}
