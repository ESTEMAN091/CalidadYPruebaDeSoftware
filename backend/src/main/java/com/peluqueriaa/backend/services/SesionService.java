package com.peluqueriaa.backend.services;

import com.peluqueriaa.backend.entities.UsuarioSesion;
import jakarta.servlet.http.HttpSession;
import org.springframework.stereotype.Service;

@Service
public class SesionService {

    public void guardarUsuario(HttpSession session, UsuarioSesion usuario) {
        session.setAttribute("usuario", usuario);
    }

    public UsuarioSesion obtenerUsuario(HttpSession session) {
        return (UsuarioSesion) session.getAttribute("usuario");
    }

    public boolean haySesion(HttpSession session) {
        return obtenerUsuario(session) != null;
    }

    public boolean esAdmin(HttpSession session) {
        UsuarioSesion usuario = obtenerUsuario(session);
        if (usuario == null) return false;
        return usuario.getRol().equalsIgnoreCase("ADMIN");
    }

    public void cerrarSesion(HttpSession session) {
        session.invalidate();
    }
}