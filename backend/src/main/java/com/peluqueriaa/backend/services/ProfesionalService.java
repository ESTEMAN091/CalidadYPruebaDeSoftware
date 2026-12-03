package com.peluqueriaa.backend.services;

import com.peluqueriaa.backend.entities.Profesional;
import com.peluqueriaa.backend.repositories.ProfesionalRepository;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class ProfesionalService {

    private final ProfesionalRepository profesionalRepository;

    public ProfesionalService(ProfesionalRepository profesionalRepository) {
        this.profesionalRepository = profesionalRepository;
    }

    public List<Profesional> obtenerTodos() {
        return profesionalRepository.findAll();
    }

    public List<Profesional> obtenerActivos() {
        return profesionalRepository.findByActivoTrue();
    }

    public Profesional obtenerPorId(Long id) {
        return profesionalRepository.findById(id).orElse(null);
    }

    public Profesional guardar(Profesional profesional) {
        return profesionalRepository.save(profesional);
    }

    public Profesional actualizar(Long id, Profesional datos) {
        Profesional existente = obtenerPorId(id);
        if (existente == null) return null;

        existente.setNombre(datos.getNombre());
        existente.setEspecialidad(datos.getEspecialidad());
        existente.setCorreo(datos.getCorreo());
        existente.setTelefono(datos.getTelefono());
        existente.setActivo(datos.getActivo());
        return profesionalRepository.save(existente);
    }

    public String eliminar(Long id) {
        if (profesionalRepository.existsById(id)) {
            profesionalRepository.deleteById(id);
            return "Profesional eliminado correctamente";
        }
        return "Profesional no encontrado";
    }
}