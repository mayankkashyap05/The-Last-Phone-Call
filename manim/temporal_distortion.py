"""
Manim supplementary cinematic VFX 1: Temporal Distortion Ripples.
Renders subtle concentric supernatural refraction ripples & chromatic arc echoes
with transparent alpha background — NO math formulas, axes, or diagrams.
Composited over the smartphone in Scene 09 (Calling the Past) and Scene 12 (Final Twist).
"""
import numpy as np
from manim import *

config.pixel_width = 540
config.pixel_height = 960
config.frame_width = 9.0
config.frame_height = 16.0
config.frame_rate = 30
config.transparent = True


class TemporalDistortion(Scene):
    def construct(self):
        # 3.0 seconds = 90 transparent frames, centered slightly below middle (where smartphone sits)
        center = np.array([0.0, -1.1, 0.0])
        t_tracker = ValueTracker(0.0)

        rings = VGroup()
        num_rings = 7
        for i in range(num_rings):
            # Subtle dual chromatic-split wave arcs (cool cyan-teal & faint warm amber)
            col = "#7ad7f0" if i % 2 == 0 else "#f2b866"
            ring = VMobject()
            ring.set_stroke(color=col, width=2.2 if i % 2 == 0 else 1.4, opacity=0.0)
            ring.set_fill(opacity=0.0)
            idx = i

            def make_updater(k, base_col):
                def upd(mob):
                    t = t_tracker.get_value()
                    phase = (t * 0.95 + k / num_rings) % 1.0
                    # Reverse-pull feel on alternating rings for time-reversal unease
                    r = 0.55 + phase * 3.9
                    fade = np.sin(phase * np.pi) ** 1.6
                    global_env = np.sin(np.clip(t / 3.0, 0, 1) * np.pi) ** 0.7
                    ang = np.linspace(0, TAU, 72)
                    # Subtle organic wave warp around ring
                    warp = (
                        0.08 * np.sin(ang * 5.0 + t * 5.5 + k)
                        + 0.05 * np.cos(ang * 9.0 - t * 7.2 + k * 2.1)
                    )
                    rr = r * (1.0 + warp)
                    pts = np.column_stack([
                        center[0] + rr * np.cos(ang) * 0.92,
                        center[1] + rr * np.sin(ang) * 1.18,
                        np.zeros_like(ang),
                    ])
                    mob.set_points_smoothly(pts)
                    mob.set_stroke(
                        color=base_col,
                        width=max(0.5, 3.0 * (1.0 - phase * 0.7)),
                        opacity=float(np.clip(fade * global_env * 0.42, 0.0, 0.45)),
                    )
                return upd

            ring.add_updater(make_updater(idx, col))
            rings.add(ring)

        # Delicate counter-rotating partial glitch halo arcs
        arcs = VGroup()
        for j in range(4):
            arc = Arc(
                radius=1.3 + j * 0.55,
                start_angle=j * 1.4,
                angle=0.85,
                stroke_width=1.8,
                color="#b8e8ff" if j % 2 == 0 else "#ffcf85",
                stroke_opacity=0.0,
            ).move_arc_center_to(center)
            jj = j

            def make_arc_upd(k):
                def upd(mob):
                    t = t_tracker.get_value()
                    global_env = np.sin(np.clip(t / 3.0, 0, 1) * np.pi) ** 0.8
                    flicker = 0.55 + 0.45 * np.sin(t * 19.0 + k * 2.7)
                    ang_start = k * 1.55 - t * (1.6 + k * 0.45)  # backwards sweep!
                    new_arc = Arc(
                        radius=1.15 + k * 0.48 + 0.08 * np.sin(t * 4.0 + k),
                        start_angle=ang_start,
                        angle=0.72 + 0.25 * np.sin(t * 3.1 + k),
                    ).move_arc_center_to(center)
                    mob.set_points(new_arc.get_points())
                    mob.set_stroke(
                        color="#9ee2fa" if k % 2 == 0 else "#f7c47a",
                        width=1.5,
                        opacity=float(np.clip(global_env * flicker * 0.34, 0, 0.38)),
                    )
                return upd

            arc.add_updater(make_arc_upd(jj))
            arcs.add(arc)

        self.add(rings, arcs)
        self.play(t_tracker.animate.set_value(3.0), run_time=3.0, rate_func=linear)
