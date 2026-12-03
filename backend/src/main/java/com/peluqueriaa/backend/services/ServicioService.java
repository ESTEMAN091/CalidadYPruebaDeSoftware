package com.peluqueriaa.backend.services;
import com.peluqueriaa.backend.entities.Servicio;
import com.peluqueriaa.backend.repositories.ServicioRepository;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class ServicioService {

    private final ServicioRepository servicioRepository;

    public ServicioService(ServicioRepository servicioRepository) {
        this.servicioRepository = servicioRepository;
    }

    public List<Servicio> obtenerTodos() {
        return servicioRepository.findAll();
    }

    public Servicio obtenerPorId(Long id) {
        return servicioRepository.findById(id).orElse(null);
    }

    public Servicio guardar(Servicio servicio) {
        if (servicio.getDuracion() <= 0 || servicio.getPrecio() <= 0) return null;
        return servicioRepository.save(servicio);
    }

    public Servicio actualizar(Long id, Servicio datos) {
        Servicio existente = obtenerPorId(id);
        if (existente == null) return null;

        existente.setNombre(datos.getNombre());
        existente.setDescripcion(datos.getDescripcion());
        existente.setDuracion(datos.getDuracion());
        existente.setPrecio(datos.getPrecio());
        return servicioRepository.save(existente);
    }

    public String eliminar(Long id) {
        if (servicioRepository.existsById(id)) {
            servicioRepository.deleteById(id);
            return "Servicio eliminado correctamente";
        }
        return "Servicio no encontrado";
    }
}