package io.github.schmittsteven.germanjobradar.jobs;

import org.jspecify.annotations.Nullable;

/** In €, as the source states it, so it can be nonsense. {@code to} is null for a fixed salary. */
public record Salary(double from, @Nullable Double to, SalaryPeriod period) {
}
