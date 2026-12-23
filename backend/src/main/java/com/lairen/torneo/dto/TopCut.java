package com.lairen.torneo.dto;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Top cut válido: null (sin top) o cuántos pasan, 2 o más. */
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = TopCut.Validador.class)
public @interface TopCut {

    String message() default "tienen que pasar 2 o más";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

    class Validador implements ConstraintValidator<TopCut, Integer> {
        @Override
        public boolean isValid(Integer valor, ConstraintValidatorContext contexto) {
            return valor == null || valor >= 2;
        }
    }
}
