package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotNull;

public record DropRequest(@NotNull Boolean drop) {
}
