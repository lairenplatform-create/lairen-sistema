package com.lairen.torneo.dto;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.util.Set;

/** Top cut válido: null (sin top), 4, 8, 16 o 32. */
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = TopCut.Validador.class)
public @interface TopCut {

    String message() default "el top puede ser 4, 8, 16 o 32 (o sin top)";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

    class Validador implements ConstraintValidator<TopCut, Integer> {
        private static final Set<Integer> VALIDOS = Set.of(4, 8, 16, 32);

        @Override
        public boolean isValid(Integer valor, ConstraintValidatorContext contexto) {
            return valor == null || VALIDOS.contains(valor);
        }
    }
}
