package com.peluqueriaa.backend.repositories;

import com.peluqueriaa.backend.entities.Profesional;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ProfesionalRepository extends JpaRepository<Profesional, Long> {
    List<Profesional> findByActivoTrue();
}