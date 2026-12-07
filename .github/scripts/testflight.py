#!/usr/bin/env python3
"""BuPlak: TestFlight dış test kurulumu (App Store Connect API).

Kişisel bilgiler (iletişim) yalnızca secret'lardan okunur ve loglara YAZILMAZ.
Adımlar sırasıyla, tekrar çalıştırılabilir (idempotent):
  bilgi   -> test bilgisi (tr), gizlilik URL'si, inceleme iletişim bilgisi
  grup    -> dış test grubu + build'i gruba ekle + "Neyi test etmeli"
  gonder  -> Beta App Review'a gönder
  link    -> herkese açık bağlantıyı aç
"""
import json, os, sys, time, urllib.request, urllib.error, urllib.parse
import jwt

KID = os.environ["ASC_KEY_ID"]; ISS = os.environ.get("ASC_ISSUER_ID", "")
P8 = os.environ["ASC_KEY_P8"]; BUNDLE = os.environ["IOS_BUNDLE_ID"]
ADIM = os.environ.get("ADIM", "durum"); BUILD_NO = os.environ.get("BUILD_NO", "")
GROUP = "BuPlak Dış Test"
API = "https://api.appstoreconnect.apple.com"
PRIVACY = "https://beguney.github.io/bu-plak/gizlilik.html"
MARKETING = "https://beguney.github.io/bu-plak/"
DESC = ("BuPlak, plak koleksiyonunu telefonunda düzenli tutman için yapılmış sade bir uygulama. "
        "Plağın barkodunu ya da kapağını tara, plak arşivinden bilgileri otomatik gelsin; "
        "rafını Yan yana, Kasa, Izgara ve Liste görünümlerinde gez. Parça listeleri, kısa "
        "önizlemeler ve albüm hikayeleri detay sayfasında. İstersen Google ile giriş yapıp "
        "koleksiyonunu yedekleyebilir ve arkadaşlarınla paylaşabilirsin.")
WHATS_NEW = ("Barkod ya da kapak tarayarak plak ekle, rafını farklı görünümlerde gez, "
             "Google ile giriş yapıp arkadaş ekle. Hata ya da öneri için ekran görüntüsü "
             "alıp TestFlight üzerinden geri bildirim gönderebilirsin.")
NOTES = ("BuPlak is a personal vinyl record collection app. Sign-in is optional: the app "
         "works fully without an account (records are stored on the device). Google sign-in "
         "is only used for cloud backup and sharing shelves with friends. To test: tap Tara "
         "and scan a vinyl barcode, or add a record manually.")


def token():
    now = int(time.time())
    body = {"iat": now, "exp": now + 900, "aud": "appstoreconnect-v1"}
    if ISS: body["iss"] = ISS
    else: body["sub"] = "user"
    return jwt.encode(body, P8, algorithm="ES256", headers={"kid": KID, "typ": "JWT"})


def call(method, path, data=None):
    req = urllib.request.Request(API + path, method=method,
        data=json.dumps(data).encode() if data is not None else None,
        headers={"Authorization": "Bearer " + token(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read(); return r.status, (json.loads(t) if t else {})
    except urllib.error.HTTPError as e:
        t = e.read().decode(errors="replace")
        try: t = json.loads(t)
        except Exception: pass
        return e.code, t


def err(body):
    if isinstance(body, dict) and body.get("errors"):
        return "; ".join(f"{e.get('code')}: {e.get('detail') or e.get('title')}" for e in body["errors"])
    return str(body)[:600]


def must(res, what):
    code, body = res
    if code >= 300:
        print(f"HATA ({what}): {code} {err(body)}"); sys.exit(1)
    print(f"tamam: {what} ({code})")
    return body


q = urllib.parse.quote
apps = must(call("GET", f"/v1/apps?filter[bundleId]={q(BUNDLE)}"), "uygulama")["data"]
if not apps: print("Uygulama bulunamadı"); sys.exit(1)
APP = apps[0]["id"]; print("Uygulama:", apps[0]["attributes"].get("name"))

# --- builds
bl = must(call("GET", f"/v1/builds?filter[app]={APP}&sort=-uploadedDate&limit=10"
               "&include=buildBetaDetail,betaAppReviewSubmission"), "build listesi")
inc = {(i["type"], i["id"]): i for i in bl.get("included", [])}
for b in bl["data"]:
    a = b["attributes"]; bd = b["relationships"].get("buildBetaDetail", {}).get("data")
    st = inc.get(("buildBetaDetails", bd["id"]), {}).get("attributes", {}) if bd else {}
    print(f"  build {a['version']}: {a.get('processingState')} şifreleme={a.get('usesNonExemptEncryption')} "
          f"iç={st.get('internalBuildState')} dış={st.get('externalBuildState')} süresi={a.get('expirationDate')}")
cands = [b for b in bl["data"] if not BUILD_NO or b["attributes"]["version"] == BUILD_NO]
if not cands: print("Build bulunamadı:", BUILD_NO); sys.exit(1)
BUILD = cands[0]; BID = BUILD["id"]; print("Seçilen build:", BUILD["attributes"]["version"])

# --- groups
groups = must(call("GET", f"/v1/apps/{APP}/betaGroups?limit=50"), "gruplar")["data"]
for g in groups:
    a = g["attributes"]
    print(f"  grup '{a['name']}': iç={a.get('isInternalGroup')} link={a.get('publicLinkEnabled')} {a.get('publicLink') or ''}")
ext = next((g for g in groups if not g["attributes"].get("isInternalGroup") and g["attributes"]["name"] == GROUP), None)

# --- localizations / review detail status
locs = must(call("GET", f"/v1/apps/{APP}/betaAppLocalizations"), "test bilgisi")["data"]
for l in locs:
    a = l["attributes"]
    print(f"  dil {a['locale']}: açıklama={'var' if a.get('description') else 'yok'} "
          f"geribildirim={'var' if a.get('feedbackEmail') else 'yok'} gizlilik={a.get('privacyPolicyUrl')}")
rd = must(call("GET", f"/v1/apps/{APP}/betaAppReviewDetail"), "inceleme bilgisi")["data"]
ra = rd["attributes"]
print("  inceleme iletişim:", "tam" if all(ra.get(k) for k in ("contactFirstName", "contactLastName", "contactPhone", "contactEmail")) else "eksik")

if ADIM == "durum":
    sub = must(call("GET", f"/v1/builds/{BID}/betaAppReviewSubmission"), "inceleme durumu").get("data")
    print("  beta inceleme:", sub["attributes"] if sub else "gönderilmedi")
    sys.exit(0)

steps = {"bilgi": 1, "grup": 2, "gonder": 3, "link": 4, "hepsi": 4}[ADIM]

if steps >= 1 and ADIM in ("bilgi", "hepsi"):
    email = os.environ.get("BETA_EMAIL", "").strip()
    if not email: print("BETA_EMAIL secret'ı yok"); sys.exit(1)
    attrs = {"description": DESC, "feedbackEmail": email, "privacyPolicyUrl": PRIVACY, "marketingUrl": MARKETING}
    for loc in ("tr", "en-US"):
        have = next((l for l in locs if l["attributes"]["locale"] == loc), None)
        if have:
            must(call("PATCH", f"/v1/betaAppLocalizations/{have['id']}",
                      {"data": {"type": "betaAppLocalizations", "id": have["id"], "attributes": attrs}}), f"test bilgisi güncelle {loc}")
        elif loc == "tr" or not locs:
            must(call("POST", "/v1/betaAppLocalizations", {"data": {"type": "betaAppLocalizations",
                 "attributes": dict(attrs, locale=loc),
                 "relationships": {"app": {"data": {"type": "apps", "id": APP}}}}}), f"test bilgisi oluştur {loc}")
    must(call("PATCH", f"/v1/betaAppReviewDetails/{rd['id']}", {"data": {"type": "betaAppReviewDetails", "id": rd["id"],
         "attributes": {"contactFirstName": os.environ["BETA_FIRST"].strip(), "contactLastName": os.environ["BETA_LAST"].strip(),
                        "contactPhone": os.environ["BETA_PHONE"].strip(), "contactEmail": email,
                        "demoAccountRequired": False, "notes": NOTES}}}), "inceleme iletişim bilgisi")

if steps >= 2 and ADIM in ("grup", "hepsi", "gonder", "link"):
    if BUILD["attributes"].get("usesNonExemptEncryption") is None:
        must(call("PATCH", f"/v1/builds/{BID}", {"data": {"type": "builds", "id": BID,
             "attributes": {"usesNonExemptEncryption": False}}}), "şifreleme beyanı")
    if not ext:
        ext = must(call("POST", "/v1/betaGroups", {"data": {"type": "betaGroups", "attributes": {"name": GROUP},
                   "relationships": {"app": {"data": {"type": "apps", "id": APP}}}}}), "dış grup oluştur")["data"]
    code, body = call("POST", f"/v1/betaGroups/{ext['id']}/relationships/builds", {"data": [{"type": "builds", "id": BID}]})
    print("build gruba ekle:", code, "" if code < 300 else err(body))
    bbl = must(call("GET", f"/v1/builds/{BID}/betaBuildLocalizations"), "neyi test etmeli")["data"]
    have = next((l for l in bbl if l["attributes"]["locale"] == "tr"), None)
    if have:
        must(call("PATCH", f"/v1/betaBuildLocalizations/{have['id']}", {"data": {"type": "betaBuildLocalizations",
             "id": have["id"], "attributes": {"whatsNew": WHATS_NEW}}}), "neyi test etmeli güncelle")
    else:
        must(call("POST", "/v1/betaBuildLocalizations", {"data": {"type": "betaBuildLocalizations",
             "attributes": {"locale": "tr", "whatsNew": WHATS_NEW},
             "relationships": {"build": {"data": {"type": "builds", "id": BID}}}}}), "neyi test etmeli oluştur")

if ADIM in ("gonder", "hepsi"):
    sub = call("GET", f"/v1/builds/{BID}/betaAppReviewSubmission")[1].get("data")
    if sub: print("zaten gönderilmiş:", sub["attributes"])
    else:
        must(call("POST", "/v1/betaAppReviewSubmissions", {"data": {"type": "betaAppReviewSubmissions",
             "relationships": {"build": {"data": {"type": "builds", "id": BID}}}}}), "Beta App Review'a gönder")

if ADIM in ("link", "hepsi"):
    code, body = call("PATCH", f"/v1/betaGroups/{ext['id']}", {"data": {"type": "betaGroups", "id": ext["id"],
                      "attributes": {"publicLinkEnabled": True, "publicLinkLimitEnabled": True, "publicLinkLimit": 1000,
                                     "feedbackEnabled": True}}})
    if code < 300: print("HERKESE AÇIK LİNK:", body["data"]["attributes"].get("publicLink"))
    else: print("link açılamadı (inceleme bitince tekrar):", code, err(body))
