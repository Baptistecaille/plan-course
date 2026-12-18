import { BaseSideService } from '@zeppos/zml/base-side'
import { PLAN_URL } from './config'

// Tourne dans l'app Zepp du téléphone : télécharge le plan et le renvoie à la montre.
AppSideService(
  BaseSideService({
    onInit() {},
    onRun() {},
    onDestroy() {},

    onRequest(req, res) {
      if (req.method !== 'plan.get') {
        res('méthode inconnue : ' + req.method)
        return
      }
      if (!PLAN_URL) {
        res('PLAN_URL vide dans app-side/config.js')
        return
      }
      // Paramètre anti-cache : les CDN peuvent garder l'ancienne version quelques minutes.
      const url = PLAN_URL + (PLAN_URL.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now()
      this.fetch({ url, method: 'GET' })
        .then((r) => {
          if (!(r.status >= 200 && r.status < 300)) throw new Error('HTTP ' + r.status)
          const plan = typeof r.body === 'string' ? JSON.parse(r.body) : r.body
          res(null, { plan })
        })
        .catch((e) => res('téléchargement du plan impossible : ' + e.message))
    }
  })
)
