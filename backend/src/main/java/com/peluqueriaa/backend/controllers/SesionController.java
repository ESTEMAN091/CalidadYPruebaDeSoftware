package com.peluqueriaa.backend.controllers;

import com.peluqueriaa.backend.entities.LoginRequest;
import com.peluqueriaa.backend.entities.Usuario;
import com.peluqueriaa.backend.entities.UsuarioSesion;
import com.peluqueriaa.backend.services.SesionService;
import com.peluqueriaa.backend.services.UsuarioService;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/sesion")
public class SesionController {

    private final UsuarioService usuarioService;
    private final SesionService sesionService;

    public SesionController(UsuarioService usuarioService, SesionService sesionService) {
        this.usuarioService = usuarioService;
        this.sesionService = sesionService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest datos, HttpSession session){
        Usuario usuario = usuarioService.autenticar(datos.getCorreo(), datos.getContrasena());

        if (usuario == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("mensaje", "Credenciales incorrectas"));
        }

        UsuarioSesion usuarioSesion = new UsuarioSesion(
            usuario.getId(), usuario.getNombre(), usuario.getCorreo(), usuario.getRol()
        );
        sesionService.guardarUsuario(session, usuarioSesion);

        return ResponseEntity.ok(Map.of(
            "mensaje", "Inicio de sesión exitoso",
            "usuario", usuarioSesion
        ));
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpSession session) {
        sesionService.cerrarSesion(session);
        return ResponseEntity.ok(Map.of("mensaje", "Sesión cerrada correctamente"));
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(HttpSession session) {
        UsuarioSesion usuario = sesionService.obtenerUsuario(session);
        if (usuario == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("mensaje", "No hay sesión activa"));
        }
        return ResponseEntity.ok(usuario);
    }
}