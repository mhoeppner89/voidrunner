// Confirm a consumable on a fresh hold. Bind the press to what was actually
// shown, since the next host snapshot can change either the cost or the target.
export const COMMIT_MS = 650;

export class FlightInteraction {
    show(id, verb, costsItem) {
        if (id !== this.id || verb !== this.verb || costsItem !== this.costsItem) this.cancel();
        this.id = id;
        this.verb = verb;
        this.costsItem = costsItem;
    }

    cancel() {
        this.started = undefined;
        this.progress = 0;
    }

    update(pressed, held, now, id, verb) {
        if (!verb || id !== this.id || verb !== this.verb) {
            this.cancel();
            return false;
        }
        if (pressed) {
            this.cancel();
            if (!this.costsItem) return true;
            this.started = now;
            this.heldId = id;
            this.heldVerb = verb;
        }
        if (!held || this.heldId !== id || this.heldVerb !== verb) this.cancel();
        if (this.started === undefined) return false;
        this.progress = (now - this.started) / COMMIT_MS;
        if (this.progress < 1) return false;
        this.cancel();
        return true;
    }
}
