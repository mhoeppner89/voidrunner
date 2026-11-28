"""Reusable cargo and turret seats for the generic station Blender builders."""
import bpy


def prop_socket(kind, objects, frame, position, yaw=None, **dimensions):
    socket = bpy.data.objects.new(f"socket_{kind}_{len(objects) + 1:03}", None)
    bpy.context.scene.collection.objects.link(socket)
    socket.location = frame.p(*position)
    socket.rotation_euler.z = frame.a if yaw is None else yaw
    socket.empty_display_type = "ARROWS"
    socket.empty_display_size = .7
    for key, value in dimensions.items():
        socket[key] = value
    objects.append(socket)
    return socket
