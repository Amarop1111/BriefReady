import { DurableObject } from "cloudflare:workers"
import { finish, reserve, type Limits } from "./budget"

export { default } from "./index"

// Only the Worker binding exposes these methods. No client data crosses it.
export class AiBudget extends DurableObject<Limits> {
  reserve() {
    return reserve(this.ctx.storage.kv, this.env, Date.now())
  }

  finish(id: string, cooldown: number) {
    finish(this.ctx.storage.kv, id, cooldown, Date.now())
  }
}
