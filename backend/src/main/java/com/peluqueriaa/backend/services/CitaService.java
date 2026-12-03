package com.peluqueriaa.backend.services;

import com.peluqueriaa.backend.entities.*;
import com.peluqueriaa.backend.repositories.*;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.util.List;

@Service
public class CitaService {

    private final CitaRepository citaRepository;
    private final ProfesionalRepository profesionalRepository;
    private final ServicioRepository servicioRepository;
    private final HorarioDisponibleRepository horarioRepository;

    public CitaService(CitaRepository citaRepository,
                    ProfesionalRepository profesionalRepository,
                    ServicioRepository servicioRepository,
                    HorarioDisponibleRepository horarioRepository) {
        this.citaRepository = citaRepository;
        this.profesionalRepository = profesionalRepository;
        this.servicioRepository = servicioRepository;
        this.horarioRepository = horarioRepository;
    }

    public List<Cita> obtenerTodos() {
        return citaRepository.findAll();
    }

    public List<Cita> obtenerMisCitas(Long usuarioId) {
        return citaRepository.findByUsuarioId(usuarioId);
    }

    public Cita obtenerPorId(Long id) {
        return citaRepository.findById(id).orElse(null);
    }

    public Cita guardar(Cita cita, Usuario usuarioSesion) {
        // No se puede crear en fecha pasada
        if (cita.getFecha().isBefore(LocalDate.now())) return null;

        // Verificar profesional activo
        Profesional profesional = profesionalRepository
            .findById(cita.getProfesional().getId()).orElse(null);
        if (profesional == null || !profesional.getActivo()) return null;

        // Verificar que el profesional ofrece el servicio
        Servicio servicio = servicioRepository
            .findById(cita.getServicio().getId()).orElse(null);
        if (servicio == null) return null;

        boolean ofreceServicio = profesional.getServicios().stream()
            .anyMatch(s -> s.getId().equals(servicio.getId()));
        if (!ofreceServicio) return null;

        // Marcar horario como no disponible
        HorarioDisponible horario = horarioRepository
            .findByProfesionalIdAndDisponibleTrue(profesional.getId())
            .stream()
            .filter(h -> h.getFecha().equals(cita.getFecha())
                    && h.getHora().equals(cita.getHora()))
            .findFirst().orElse(null);
        if (horario == null) return null;

        horario.setDisponible(false);
        horarioRepository.save(horario);

        cita.setUsuario(usuarioSesion);
        cita.setProfesional(profesional);
        cita.setServicio(servicio);
        return citaRepository.save(cita);
    }
}