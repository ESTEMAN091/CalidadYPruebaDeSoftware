package com.peluqueriaa.backend.repositories;

import com.peluqueriaa.backend.entities.HorarioDisponible;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface HorarioDisponibleRepository extends JpaRepository<HorarioDisponible, Long> {
    List<HorarioDisponible> findByProfesionalId(Long profesionalId);
    List<HorarioDisponible> findByProfesionalIdAndDisponibleTrue(Long profesionalId);
}