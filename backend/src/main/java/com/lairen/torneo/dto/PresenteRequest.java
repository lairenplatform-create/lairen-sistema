package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotNull;

public record PresenteRequest(@NotNull Boolean presente) {
}
