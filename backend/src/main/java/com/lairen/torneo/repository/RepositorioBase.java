package com.lairen.torneo.repository;

import com.lairen.torneo.entity.EntidadBase;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import java.util.List;
import java.util.Optional;

/**
 * Operaciones comunes de todos los repositorios, con EntityManager (JPA) sobre Hibernate.
 * Cada repositorio concreto la extiende y agrega solo sus consultas HQL.
 *
 * Los repositorios no abren transacciones: eso lo hacen los servicios con @Transactional.
 */
public abstract class RepositorioBase<T extends EntidadBase> {

    @PersistenceContext
    protected EntityManager em;

    private final Class<T> tipo;

    protected RepositorioBase(Class<T> tipo) {
        this.tipo = tipo;
    }

    public Optional<T> buscarPorId(Long id) {
        return Optional.ofNullable(em.find(tipo, id));
    }

    /** Referencia sin ir a la base (útil para asignar relaciones cuando solo se tiene el id). */
    public T referencia(Long id) {
        return em.getReference(tipo, id);
    }

    public List<T> listarTodos() {
        return em.createQuery("from " + tipo.getSimpleName() + " e order by e.id", tipo)
                .getResultList();
    }

    public long contar() {
        return em.createQuery("select count(e) from " + tipo.getSimpleName() + " e", Long.class)
                .getSingleResult();
    }

    /** Inserta si la entidad es nueva, o actualiza si ya tiene id. */
    public T guardar(T entidad) {
        if (entidad.getId() == null) {
            em.persist(entidad);
            return entidad;
        }
        return em.merge(entidad);
    }

    public void borrar(T entidad) {
        em.remove(em.contains(entidad) ? entidad : em.merge(entidad));
    }

    /** Envía a la base los cambios pendientes (dispara las restricciones en ese momento). */
    public void flush() {
        em.flush();
    }

    /** Ese texto en minúscula y sin tildes, como lo deja JugadorConsultaService.normalizar. */
    protected static String sinTildes(String texto) {
        return "lower(function('translate', " + texto + ", 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun'))";
    }

    /**
     * Primer resultado de una consulta, o vacío.
     * Usa getResultList y no getResultStream: fuera de una transacción el EntityManager se cierra
     * al terminar la llamada y un stream quedaría leyendo un ResultSet cerrado.
     */
    protected Optional<T> primero(TypedQuery<T> consulta) {
        return consulta.setMaxResults(1).getResultList().stream().findFirst();
    }
}
