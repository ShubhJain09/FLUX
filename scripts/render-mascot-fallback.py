"""Render the FLUX character fallback stills from a TEMPORARY COPY of the polished master. Never saves the .blend."""
import sys, bpy, math
from mathutils import Vector
argv = sys.argv[sys.argv.index("--") + 1:]
out_dir, mode, scale = argv[0], argv[1], float(argv[2]) if len(argv) > 2 else 1.0
preset = argv[3] if len(argv) > 3 else "night"
scene = bpy.context.scene
# Night recipe from FLUX-assets/scripts/build_studio.py LOOKS["01-night"]; lights in Key, Fill, Rim, Edge, Catchlight order.
# Hero grade: the character watches a night city, so light comes from the city side (ahead of the cat): a cool key
# and warm city fill rim the head, ears and tail, while the back facing the camera stays charcoal.
NIGHT = ((0.014, 0.020, 0.035), 0.06, ((420, (0.62, 0.76, 1)), (170, (1, 0.62, 0.40)), (110, (0.55, 0.70, 1)), (95, (1, 0.57, 0.33)), (10, (0.94, 0.96, 1))))
# Scene presets (Key, Fill, Rim, Edge, Catchlight) plus the city-rim colour/energy, matched to each footage scene.
PRESETS = {
    "night": (NIGHT, (0.60, 0.74, 1.0), 360),
    "singapore": (((0.014, 0.020, 0.035), 0.07, ((430, (1.0, 0.70, 0.46)), (160, (0.96, 0.56, 0.62)), (105, (0.60, 0.72, 1.0)), (95, (1.0, 0.52, 0.40)), (10, (1, 0.96, 0.92)))), (1.0, 0.68, 0.48), 320),
    "mumbai": (((0.014, 0.020, 0.035), 0.065, ((420, (0.62, 0.76, 1.0)), (150, (1.0, 0.66, 0.42)), (120, (0.55, 0.70, 1.0)), (90, (1.0, 0.60, 0.35)), (10, (0.94, 0.96, 1)))), (0.62, 0.76, 1.0), 360),
    "tokyo": (((0.014, 0.020, 0.035), 0.07, ((410, (1.0, 0.86, 0.72)), (150, (0.62, 0.82, 1.0)), (110, (0.62, 0.72, 1.0)), (95, (1.0, 0.56, 0.68)), (10, (1, 0.97, 0.94)))), (0.92, 0.86, 1.0), 330),
    "expressway": (((0.014, 0.020, 0.035), 0.06, ((380, (0.86, 0.90, 1.0)), (150, (1.0, 0.36, 0.30)), (120, (0.55, 0.68, 1.0)), (110, (1.0, 0.42, 0.32)), (10, (0.95, 0.96, 1)))), (1.0, 0.48, 0.40), 300),
}
STUDIO = ((0.38, 0.39, 0.42), 0.27, ((510, (1.00, 0.96, 0.92)), (190, (0.91, 0.95, 1.00)), (530, (0.89, 0.94, 1.00)), (90, (0.94, 0.97, 1.00)), (26, (1, 0.98, 0.95))))
def lighting(recipe):
    _, strength, lights = recipe
    bg = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Strength"].default_value = strength
    for name, (power, color) in zip(("Key", "Fill", "Rim", "Edge", "Catchlight"), lights):
        lamp = bpy.data.lights[f"Studio | {name}"]; lamp.energy = power; lamp.color = color

def concrete(name, base_dark, base_light):
    """Dark weathered concrete: subtle albedo variation, fine pitting and a little roughness variation (no flat slab)."""
    mat = bpy.data.materials.new(name); mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    coord = nodes.new("ShaderNodeTexCoord")
    broad = nodes.new("ShaderNodeTexNoise"); broad.inputs["Scale"].default_value = 6; broad.inputs["Detail"].default_value = 6
    fine = nodes.new("ShaderNodeTexNoise"); fine.inputs["Scale"].default_value = 260; fine.inputs["Detail"].default_value = 4
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*base_dark, 1); ramp.color_ramp.elements[1].color = (*base_light, 1)
    links.new(coord.outputs["Object"], broad.inputs["Vector"]); links.new(coord.outputs["Object"], fine.inputs["Vector"])
    links.new(broad.outputs["Fac"], ramp.inputs["Fac"]); links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    rough = nodes.new("ShaderNodeMapRange"); rough.inputs["To Min"].default_value = 0.82; rough.inputs["To Max"].default_value = 0.95
    links.new(broad.outputs["Fac"], rough.inputs["Value"]); links.new(rough.outputs["Result"], bsdf.inputs["Roughness"])
    bump = nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.16; bump.inputs["Distance"].default_value = 0.002
    links.new(fine.outputs["Fac"], bump.inputs["Height"]); links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Specular IOR Level"].default_value = 0.15
    return mat

def box(name, x0, x1, y0, y1, z0, z1, mat, bevel):
    bpy.ops.mesh.primitive_cube_add(size=1)
    ob = bpy.context.active_object; ob.name = name
    ob.scale = (x1 - x0, y1 - y0, z1 - z0); ob.location = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    bpy.ops.object.transform_apply(scale=True)
    mod = ob.modifiers.new("Bevel", "BEVEL"); mod.width = bevel; mod.segments = 3; mod.limit_method = "ANGLE"
    ob.data.materials.append(mat)
    return ob

def build_parapet():
    """Rooftop parapet the character sits on, facing the city (-Y). Bevelled coping (0.66 m deep, 7 cm thick, slight
    overhang) on a wall that drops out of frame. Its finished end is a corner just screen-left of the character; the run
    leaves frame on the right. Nothing needs masking: every image edge meets a screen edge or real geometry."""
    coping = concrete("Render | Parapet Coping", (0.017, 0.017, 0.019), (0.030, 0.029, 0.030))
    wall = concrete("Render | Parapet Wall", (0.010, 0.010, 0.011), (0.019, 0.018, 0.019))
    # The camera looks from +X/+Y, so +X is screen-left: the finished end sits at +X, the run recedes to -X (screen right).
    end = 0.42
    box("Render | Coping", -40.0, end, -0.36, 0.30, -0.07, 0.0, coping, 0.014)
    box("Render | Wall", -40.0, end - 0.03, -0.33, 0.27, -300.0, -0.07, wall, 0.006)

def city_rim():
    rim_data = bpy.data.lights.new("Render | City Rim", "AREA"); rim_data.energy = rim_energy * 1.1; rim_data.size = 1.4; rim_data.color = rim_colour
    rim = bpy.data.objects.new("Render | City Rim", rim_data); scene.collection.objects.link(rim)
    rim.location = (-0.5, -1.7, 1.75)
    rim.rotation_euler = (Vector((0, 0, 0.72)) - rim.location).to_track_quat("-Z", "Y").to_euler()

def lift_back_light(factor=1.5):
    """Slightly more light from the camera side so the charcoal body reads as a form, not a hole (still a dark material)."""
    lamp = bpy.data.lights["Studio | Rim"]; lamp.energy *= factor

floor = bpy.data.objects["Studio | Seamless Floor"]
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.cycles.use_denoising = True
recipe, rim_colour, rim_energy = PRESETS[preset]
if mode == "hero":
    lighting(recipe)
    lift_back_light()
    floor.hide_render = True
    build_parapet()
    city_rim()
    scene.camera = bpy.data.objects["08-hero-behind-right"]
    # Extended frame: the approved 4:5 stage stays in the top-left 1/K of the image, and the frame grows right and
    # down so the parapet runs off the viewport's right and bottom edges (the page anchors this image to that corner).
    K = 1.23
    cam = bpy.data.objects["08-hero-behind-right"].data
    cam.sensor_fit = "VERTICAL"
    cam.angle = 2 * math.atan(K * math.tan(cam.angle / 2))
    cam.shift_x = (K - 1) / 2 / K * 0.8   # shift is a fraction of the larger (vertical) dimension; width/height = 0.8
    cam.shift_y = -(K - 1) / 2 / K
    scene.render.resolution_x, scene.render.resolution_y = int(800 * K * scale), int(1000 * K * scale)
    scene.cycles.samples = 128
elif mode == "compact":
    # Phones: the same parapet. The frame keeps the stage's width and extends ×4.8 downward, so the wall runs to the
    # hero's bottom edge (the page anchors this image top-right and lets it run to the bottom; nothing is faded).
    lighting(recipe)
    lift_back_light()
    floor.hide_render = True
    build_parapet()
    city_rim()
    KY = 4.8
    cam = bpy.data.objects["08-hero-behind-right"].data
    cam.sensor_fit = "VERTICAL"
    cam.angle = 2 * math.atan(KY * math.tan(cam.angle / 2))
    cam.shift_y = -(KY - 1) / 2 / KY
    # Crop the width to the character (17–90 % of the stage frame) so the wall below is only about as wide as the
    # character; the coping and wall still leave through the right edge, which the page pins to the viewport edge.
    crop_left, crop_right = 0.17, 0.90
    cam.shift_x = ((crop_left + crop_right) / 2 - 0.5) * 800 / (1000 * KY)  # shift is in units of the frame height
    scene.camera = bpy.data.objects["08-hero-behind-right"]
    scene.render.resolution_x, scene.render.resolution_y = int(800 * (crop_right - crop_left) * scale), int(1000 * KY * scale)
    scene.cycles.samples = 128
elif mode == "icon":
    lighting(STUDIO)
    floor.hide_render = True
    scene.camera = bpy.data.objects["02-three-quarter-front"]
    scene.render.resolution_x = scene.render.resolution_y = int(1152 * scale)
    scene.cycles.samples = 96
scene.render.resolution_percentage = 100
scene.render.filepath = f"{out_dir}/{mode}-{preset}.png"
bpy.ops.render.render(write_still=True)
print("FLUX fallback rendered", scene.render.filepath, scene.render.resolution_x, scene.render.resolution_y)
