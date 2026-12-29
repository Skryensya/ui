import { fireEvent } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { destroyMount } from "../runtime/svelte-hydrate.js";
import { getAudioPlayer, mountAudioPlayer } from "./audio-player.js";

/*
 * The controller is core's and the React suite proves it at length. What only this binding can get wrong is the seam:
 * reading the settings off authored markup, handing back the controller by id, and letting go on destroy. jsdom plays
 * nothing, so the element is told what it is doing the way a browser would: a `paused` flag and the event that follows.
 */
const markup = (attrs = "") => `
  <div class="sk-audio-player" id="episode" role="group" aria-label="Episode" data-sk-audio-player ${attrs}>
    <audio src="/episode.mp3" controls></audio>
    <button type="button" data-audio-action="play" aria-label="Reproducir" data-label-pause="Pausar"></button>
  </div>`;

function setup(attrs = "") {
  document.body.innerHTML = markup(attrs);
  const root = document.getElementById("episode")!;
  const audio = root.querySelector("audio")!;
  let paused = true;
  Object.defineProperty(audio, "paused", { configurable: true, get: () => paused });
  Object.defineProperty(audio, "duration", { configurable: true, value: 120 });
  const play = vi.fn(async () => {
    paused = false;
    audio.dispatchEvent(new Event("play"));
  });
  audio.play = play;
  audio.pause = vi.fn(() => {
    paused = true;
    audio.dispatchEvent(new Event("pause"));
  });
  return { root, audio, play, button: root.querySelector("button")! };
}

afterEach(() => {
  const root = document.getElementById("episode");
  if (root) destroyMount(root);
  document.body.innerHTML = "";
});

describe("AudioPlayer Vanilla contracts", () => {
  it("mounts once and replaces the native controls", () => {
    const { root, audio } = setup();
    expect(audio.controls).toBe(true);
    expect(mountAudioPlayer(document)).toBe(1);
    expect(mountAudioPlayer(document)).toBe(0);
    expect(root.hasAttribute("data-sk-ready")).toBe(true);
    expect(audio.controls).toBe(false);
  });

  it("plays from the authored button, whose authored word follows the state", () => {
    const { play, button } = setup();
    mountAudioPlayer(document);
    fireEvent.click(button);
    expect(play).toHaveBeenCalledTimes(1);
    expect(button.getAttribute("aria-label")).toBe("Pausar");
    fireEvent.click(button);
    expect(button.getAttribute("aria-label")).toBe("Reproducir");
  });

  it("reads the skip authored on the root", () => {
    const { root, audio } = setup('data-skip="30"');
    mountAudioPlayer(document);
    fireEvent.keyDown(root, { key: "l" });
    expect(audio.currentTime).toBe(30);
  });

  it("hands back its controller by id or element, and only while mounted", () => {
    const { root } = setup();
    expect(getAudioPlayer("episode")).toBeNull();
    mountAudioPlayer(document);
    expect(getAudioPlayer("episode")).not.toBeNull();
    expect(getAudioPlayer(root)).toBe(getAudioPlayer("episode"));
    expect(getAudioPlayer("nobody")).toBeNull();
    destroyMount(root);
    expect(getAudioPlayer("episode")).toBeNull();
  });

  it("stops answering its button after destroy, and mounts again", () => {
    const { root, play, button } = setup();
    mountAudioPlayer(document);
    destroyMount(root);
    fireEvent.click(button);
    expect(play).not.toHaveBeenCalled();
    expect(mountAudioPlayer(document)).toBe(1);
  });
});
