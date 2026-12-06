"""
Manim supplementary cinematic VFX 3: Time-Loop Transition Filaments.
Subtle inward-pulling rewind ticks and faint circular time-reversal whisper streaks
bridging Scene 12 back into Scene 01 seamlessly.
"""
import numpy as np
from manim import *

config.pixel_width = 540
config.pixel_height = 960
config.frame_width = 9.0
config.frame_height = 16.0
config.frame_rate = 30
config.transparent = True


class TimeLoopTransition(Scene):
    def construct(self):
        # 1.5 seconds = 45 transparent frames (used at end of Scene 12)
        t_tracker = ValueTracker(0.0)
        center = np.array([0.0, -0.35, 0.0])

        # 12 faint radial rewind streaks sweeping counterclockwise like a clock reversing in fog
        streaks = VGroup()
        for i in range(12):
            ln = Line(ORIGIN, RIGHT * 0.4, stroke_width=1.6, color="#a8ddf2", stroke_opacity=0.0)
            streaks.add(ln)

        def upd_streaks(group):
            t = t_tracker.get_value()
            u = np.clip(t / 1.5, 0.0, 1.0)
            env = np.sin(u * np.pi) ** 1.15
            # Accelerating counterclockwise rewind angle
            spin = -TAU * 0.65 * (u ** 1.7)
            r_in = 3.8 * (1.0 - 0.68 * u) + 0.55
            for k, ln in enumerate(group):
                ang = k * (TAU / 12.0) + spin
                r_out = r_in + 0.65 + 0.45 * env
                p1 = center + np.array([r_in * np.cos(ang), r_in * np.sin(ang), 0.0])
                p2 = center + np.array([r_out * np.cos(ang), r_out * np.sin(ang), 0.0])
                ln.put_start_and_end_on(p1, p2)
                col = "#7ad7f0" if k % 3 != 0 else "#f2b866"
                ln.set_stroke(col, width=1.8 if k % 3 == 0 else 1.1, opacity=float(env * 0.36))

        streaks.add_updater(upd_streaks)

        # Two collapsing whisper rings pulling focus straight to the opening smartphone
        c_rings = VGroup()
        for j in range(2):
            c = Circle(radius=4.5, stroke_width=2.0, stroke_opacity=0.0)
            c.move_to(center)
            c_rings.add(c)

        def upd_rings(group):
            t = t_tracker.get_value()
            u = np.clip(t / 1.5, 0.0, 1.0)
            for j, c in enumerate(group):
                uu = np.clip((u - j * 0.14) / 0.86, 0.0, 1.0)
                r = max(0.2, 5.2 * ((1.0 - uu) ** 1.35) + 0.4)
                op = np.sin(uu * np.pi) * 0.38
                nc = Circle(radius=r).move_to(center)
                c.set_points(nc.get_points())
                c.set_stroke("#c8ecfa" if j == 0 else "#f2b866", width=2.2 - 0.8 * j, opacity=float(op))

        c_rings.add_updater(upd_rings)

        self.add(streaks, c_rings)
        self.play(t_tracker.animate.set_value(1.5), run_time=1.5, rate_func=linear)
