package com.peluqueriaa.backend.repositories;

import com.peluqueriaa.backend.entities.Servicio;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ServicioRepository extends JpaRepository<Servicio, Long> {
}