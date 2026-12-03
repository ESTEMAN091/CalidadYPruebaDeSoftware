package com.peluqueriaa.backend.controllers;

import com.peluqueriaa.backend.entities.Servicio;
import com.peluqueriaa.backend.services.SesionService;
import com.peluqueriaa.backend.services.ServicioService;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/servicios")
public class ServicioController {

    private final ServicioService servicioService;
    private final SesionService sesionService;

    public ServicioController(ServicioService servicioService, SesionService sesionService) {
        this.servicioService = servicioService;
        this.sesionService = sesionService;
    }

    @GetMapping
    public ResponseEntity<List<Servicio>> obtenerTodos() {
        return ResponseEntity.ok(servicioService.obtenerTodos());
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> obtenerPorId(@PathVariable Long id) {
        Servicio servicio = servicioService.obtenerPorId(id);
        if (servicio == null) return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(Map.of("mensaje", "Servicio no encontrado"));
        return ResponseEntity.ok(servicio);
    }

    @PostMapping
    public ResponseEntity<?> guardar(@RequestBody Servicio servicio, HttpSession session) {
        if (!sesionService.esAdmin(session)) return ResponseEntity.status(HttpStatus.FORBIDDEN)
            .body(Map.of("mensaje", "No tienes permiso"));
        Servicio nuevo = servicioService.guardar(servicio);
        if (nuevo == null) return ResponseEntity.status(HttpStatus.BAD_REQUEST)
            .body(Map.of("mensaje", "Duración y precio deben ser mayores a 0"));
        return ResponseEntity.status(HttpStatus.CREATED).body(nuevo);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> actualizar(@PathVariable Long id, @RequestBody Servicio servicio, HttpSession session) {
        if (!sesionService.esAdmin(session)) return ResponseEntity.status(HttpStatus.FORBIDDEN)
            .body(Map.of("mensaje", "No tienes permiso"));
        Servicio actualizado = servicioService.actualizar(id, servicio);
        if (actualizado == null) return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(Map.of("mensaje", "Servicio no encontrado"));
        return ResponseEntity.ok(actualizado);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> eliminar(@PathVariable Long id, HttpSession session) {
        if (!sesionService.esAdmin(session)) return ResponseEntity.status(HttpStatus.FORBIDDEN)
            .body(Map.of("mensaje", "No tienes permiso"));
        return ResponseEntity.ok(Map.of("mensaje", servicioService.eliminar(id)));
    }
}