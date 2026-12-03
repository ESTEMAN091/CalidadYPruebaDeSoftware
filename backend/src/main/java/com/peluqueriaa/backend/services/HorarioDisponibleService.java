package com.peluqueriaa.backend.services;

import com.peluqueriaa.backend.entities.HorarioDisponible;
import com.peluqueriaa.backend.entities.Profesional;
import com.peluqueriaa.backend.repositories.HorarioDisponibleRepository;
import com.peluqueriaa.backend.repositories.ProfesionalRepository;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.util.List;

@Service
public class HorarioDisponibleService {

    private final HorarioDisponibleRepository horarioRepository;
    private final ProfesionalRepository profesionalRepository;

    public HorarioDisponibleService(HorarioDisponibleRepository horarioRepository,
                                    ProfesionalRepository profesionalRepository) {
        this.horarioRepository = horarioRepository;
        this.profesionalRepository = profesionalRepository;
    }

    public List<HorarioDisponible> obtenerTodos() {
        return horarioRepository.findAll();
    }

    public List<HorarioDisponible> obtenerPorProfesional(Long profesionalId) {
        return horarioRepository.findByProfesionalId(profesionalId);
    }

    public List<HorarioDisponible> obtenerDisponiblesPorProfesional(Long profesionalId) {
        return horarioRepository.findByProfesionalIdAndDisponibleTrue(profesionalId);
    }

    public HorarioDisponible obtenerPorId(Long id) {
        return horarioRepository.findById(id).orElse(null);
    }

    public HorarioDisponible guardar(HorarioDisponible horario) {
        if (horario.getFecha().isBefore(LocalDate.now())) return null;

        if (horario.getProfesional() == null || horario.getProfesional().getId() == null) return null;

        Profesional profesional = profesionalRepository
            .findById(horario.getProfesional().getId()).orElse(null);
        if (profesional == null) return null;

        horario.setProfesional(profesional);
        horario.setDisponible(true);
        return horarioRepository.save(horario);
    }

    public HorarioDisponible actualizar(Long id, HorarioDisponible datos) {
        HorarioDisponible existente = obtenerPorId(id);
        if (existente == null) return null;

        existente.setFecha(datos.getFecha());
        existente.setHora(datos.getHora());
        existente.setDisponible(datos.getDisponible());
        return horarioRepository.save(existente);
    }

    public String eliminar(Long id) {
        if (horarioRepository.existsById(id)) {
            horarioRepository.deleteById(id);
            return "Horario eliminado correctamente";
        }
        return "Horario no encontrado";
    }
}