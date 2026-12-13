package com.lairen.torneo.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record EmailRequest(@NotBlank @Email(message = "no es un email válido") @Size(max = 254) String email) {
}
