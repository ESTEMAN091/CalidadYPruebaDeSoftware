package com.peluqueriaa.backend.controllers;

import com.peluqueriaa.backend.entities.HorarioDisponible;
import com.peluqueriaa.backend.services.HorarioDisponibleService;
import com.peluqueriaa.backend.services.SesionService;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/horarios")
public class HorarioDisponibleController {

    private final HorarioDisponibleService horarioService;
    private final SesionService sesionService;

    public HorarioDisponibleController(HorarioDisponibleService horarioService, SesionService sesionService) {
        this.horarioService = horarioService;
        this.sesionService = sesionService;
    }

    @GetMapping
    public ResponseEntity<List<HorarioDisponible>> obtenerTodos() {
        return ResponseEntity.ok(horarioService.obtenerTodos());
    }

    @GetMapping("/profesional/{id}")
    public ResponseEntity<List<HorarioDisponible>> obtenerPorProfesional(@PathVariable Long id) {
        return ResponseEntity.ok(horarioService.obtenerPorProfesional(id));
    }

    @GetMapping("/profesional/{id}/disponibles")
    public ResponseEntity<List<HorarioDisponible>> obtenerDisponibles(@PathVariable Long id) {
        return ResponseEntity.ok(horarioService.obtenerDisponiblesPorProfesional(id));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> obtenerPorId(@PathVariable Long id) {
        HorarioDisponible horario = horarioService.obtenerPorId(id);
        if (horario == null) return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(Map.of("mensaje", "Horario no encontrado"));
        return ResponseEntity.ok(horario);
    }

    @PostMapping
    public ResponseEntity<?> guardar(@RequestBody HorarioDisponible horario, HttpSession session) {
        if (!sesionService.esAdmin(session)) return ResponseEntity.status(HttpStatus.FORBIDDEN)
            .body(Map.of("mensaje", "No tienes permiso"));
        HorarioDisponible nuevo = horarioService.guardar(horario);
        if (nuevo == null) return ResponseEntity.status(HttpStatus.BAD_REQUEST)
            .body(Map.of("mensaje", "Fecha inválida o profesional no encontrado"));
        return ResponseEntity.status(HttpStatus.CREATED).body(nuevo);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> actualizar(@PathVariable Long id, @RequestBody HorarioDisponible horario, HttpSession session) {
        if (!sesionService.esAdmin(session)) return ResponseEntity.status(HttpStatus.FORBIDDEN)
            .body(Map.of("mensaje", "No tienes permiso"));
        HorarioDisponible actualizado = horarioService.actualizar(id, horario);
        if (actualizado == null) return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(Map.of("mensaje", "Horario no encontrado"));
        return ResponseEntity.ok(actualizado);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> eliminar(@PathVariable Long id, HttpSession session) {
        if (!sesionService.esAdmin(session)) return ResponseEntity.status(HttpStatus.FORBIDDEN)
            .body(Map.of("mensaje", "No tienes permiso"));
        return ResponseEntity.ok(Map.of("mensaje", horarioService.eliminar(id)));
    }
}