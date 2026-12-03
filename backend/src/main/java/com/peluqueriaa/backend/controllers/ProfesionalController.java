package com.peluqueriaa.backend.controllers;

import com.peluqueriaa.backend.entities.Profesional;
import com.peluqueriaa.backend.services.ProfesionalService;
import com.peluqueriaa.backend.services.SesionService;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/profesionales")
public class ProfesionalController {

    private final ProfesionalService profesionalService;
    private final SesionService sesionService;

    public ProfesionalController(ProfesionalService profesionalService, SesionService sesionService) {
        this.profesionalService = profesionalService;
        this.sesionService = sesionService;
    }

    @GetMapping
    public ResponseEntity<List<Profesional>> obtenerTodos() {
        return ResponseEntity.ok(profesionalService.obtenerTodos());
    }

    @GetMapping("/activos")
    public ResponseEntity<List<Profesional>> obtenerActivos() {
        return ResponseEntity.ok(profesionalService.obtenerActivos());
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> obtenerPorId(@PathVariable Long id) {
        Profesional profesional = profesionalService.obtenerPorId(id);
        if (profesional == null) return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(Map.of("mensaje", "Profesional no encontrado"));
        return ResponseEntity.ok(profesional);
    }

    @PostMapping
    public ResponseEntity<?> guardar(@RequestBody Profesional profesional, HttpSession session) {
        if (!sesionService.esAdmin(session)) return ResponseEntity.status(HttpStatus.FORBIDDEN)
            .body(Map.of("mensaje", "No tienes permiso"));
        return ResponseEntity.status(HttpStatus.CREATED).body(profesionalService.guardar(profesional));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> actualizar(@PathVariable Long id, @RequestBody Profesional profesional, HttpSession session) {
        if (!sesionService.esAdmin(session)) return ResponseEntity.status(HttpStatus.FORBIDDEN)
            .body(Map.of("mensaje", "No tienes permiso"));
        Profesional actualizado = profesionalService.actualizar(id, profesional);
        if (actualizado == null) return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(Map.of("mensaje", "Profesional no encontrado"));
        return ResponseEntity.ok(actualizado);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> eliminar(@PathVariable Long id, HttpSession session) {
        if (!sesionService.esAdmin(session)) return ResponseEntity.status(HttpStatus.FORBIDDEN)
            .body(Map.of("mensaje", "No tienes permiso"));
        return ResponseEntity.ok(Map.of("mensaje", profesionalService.eliminar(id)));
    }
}