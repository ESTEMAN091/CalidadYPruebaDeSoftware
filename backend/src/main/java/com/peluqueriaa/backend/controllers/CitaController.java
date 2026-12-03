package com.peluqueriaa.backend.controllers;

import com.peluqueriaa.backend.entities.Cita;
import com.peluqueriaa.backend.entities.Usuario;
import com.peluqueriaa.backend.entities.UsuarioSesion;
import com.peluqueriaa.backend.services.CitaService;
import com.peluqueriaa.backend.services.SesionService;
import com.peluqueriaa.backend.services.UsuarioService;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/citas")
public class CitaController {

    private final CitaService citaService;
    private final SesionService sesionService;
    private final UsuarioService usuarioService;

    public CitaController(CitaService citaService, SesionService sesionService, UsuarioService usuarioService) {
        this.citaService = citaService;
        this.sesionService = sesionService;
        this.usuarioService = usuarioService;
    }

    // Solo ADMIN
    @GetMapping
    public ResponseEntity<?> obtenerTodos(HttpSession session) {
        if (!sesionService.esAdmin(session)) return ResponseEntity.status(HttpStatus.FORBIDDEN)
            .body(Map.of("mensaje", "No tienes permiso"));
        return ResponseEntity.ok(citaService.obtenerTodos());
    }

    // Cliente ve sus propias citas
    @GetMapping("/mis-citas")
    public ResponseEntity<?> misCitas(HttpSession session) {
        UsuarioSesion usuarioSesion = sesionService.obtenerUsuario(session);
        if (usuarioSesion == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
            .body(Map.of("mensaje", "No hay sesión activa"));
        return ResponseEntity.ok(citaService.obtenerMisCitas(usuarioSesion.getId()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> obtenerPorId(@PathVariable Long id) {
        Cita cita = citaService.obtenerPorId(id);
        if (cita == null) return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(Map.of("mensaje", "Cita no encontrada"));
        return ResponseEntity.ok(cita);
    }

    @PostMapping
    public ResponseEntity<?> guardar(@RequestBody Cita cita, HttpSession session) {
        UsuarioSesion usuarioSesion = sesionService.obtenerUsuario(session);
        if (usuarioSesion == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
            .body(Map.of("mensaje", "No hay sesión activa"));

        Usuario usuario = usuarioService.obtenerPorId(usuarioSesion.getId());
        Cita nueva = citaService.guardar(cita, usuario);
        if (nueva == null) return ResponseEntity.status(HttpStatus.BAD_REQUEST)
            .body(Map.of("mensaje", "No se pudo crear la cita. Verifica fecha, profesional y horario."));
        return ResponseEntity.status(HttpStatus.CREATED).body(nueva);
    }
}