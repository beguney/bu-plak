#!/usr/bin/env python3
"""BuPlak CI signing helper (App Store Connect API).

Gets (or reuses) an Apple Distribution certificate whose private key we hold,
makes a fresh App Store provisioning profile for the bundle id, and writes:
  work/dist.p12, work/cert.sha1, work/profile.mobileprovision, work/state/*
We sign ourselves because cloud signing writes a designated requirement with the
team name in decomposed Unicode (Ü), which App Store validation rejects.
"""
import base64, hashlib, json, os, sys, time, urllib.request, urllib.error
import jwt
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import NameOID

KID = os.environ["ASC_KEY_ID"]; ISS = os.environ.get("ASC_ISSUER_ID", "")
P8 = os.environ["ASC_KEY_P8"]; BUNDLE = os.environ["IOS_BUNDLE_ID"]
W = sys.argv[1]; ST = os.path.join(W, "state"); os.makedirs(ST, exist_ok=True)
API = "https://api.appstoreconnect.apple.com/v1"
P12PASS = os.environ.get("P12PASS", "buplak")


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
        t = e.read().decode(errors="replace"); return e.code, t


def must(res, what):
    code, body = res
    if code >= 300:
        print(f"HATA ({what}): {code} {body}"); sys.exit(1)
    return body


# 1) certificate: reuse cached one if Apple still has it, else create
key_p, id_p, der_p = (os.path.join(ST, n) for n in ("key.pem", "cert.id", "cert.der"))
cid = None
if all(os.path.exists(p) for p in (key_p, id_p, der_p)):
    cid = open(id_p).read().strip()
    code, _ = call("GET", f"/certificates/{cid}")
    if code != 200:
        print("Önbellekteki sertifika artık geçerli değil, yenisi oluşturulacak."); cid = None
    else:
        print("Önbellekteki dağıtım sertifikası kullanılıyor:", cid)
if not cid:
    k = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    csr = (x509.CertificateSigningRequestBuilder()
           .subject_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "BuPlak CI"),
                                    x509.NameAttribute(NameOID.COUNTRY_NAME, "TR")]))
           .sign(k, hashes.SHA256()))
    pem = csr.public_bytes(serialization.Encoding.PEM).decode()
    body = must(call("POST", "/certificates", {"data": {"type": "certificates", "attributes": {
        "certificateType": "DISTRIBUTION", "csrContent": pem}}}), "sertifika oluşturma")
    cid = body["data"]["id"]
    open(key_p, "wb").write(k.private_bytes(serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    open(der_p, "wb").write(base64.b64decode(body["data"]["attributes"]["certificateContent"]))
    open(id_p, "w").write(cid)
    open(os.path.join(W, "new-cert"), "w").write("1")
    print("Yeni dağıtım sertifikası oluşturuldu:", cid)

key = serialization.load_pem_private_key(open(key_p, "rb").read(), None)
cert = x509.load_der_x509_certificate(open(der_p, "rb").read())
open(os.path.join(W, "cert.sha1"), "w").write(hashlib.sha1(open(der_p, "rb").read()).hexdigest().upper())
enc = (serialization.PrivateFormat.PKCS12.encryption_builder().kdf_rounds(50000)
       .key_cert_algorithm(pkcs12.PBES.PBESv1SHA1And3KeyTripleDESCBC).hmac_hash(hashes.SHA1())
       .build(P12PASS.encode()))
open(os.path.join(W, "dist.p12"), "wb").write(
    pkcs12.serialize_key_and_certificates(b"BuPlak CI", key, cert, None, enc))

# 2) bundle id resource
bl = must(call("GET", f"/bundleIds?filter[identifier]={BUNDLE}&limit=200"), "bundle id")
bid = next((b["id"] for b in bl["data"] if b["attributes"]["identifier"] == BUNDLE), None)
if not bid:
    print(f"HATA: {BUNDLE} Bundle ID'si hesapta bulunamadı"); sys.exit(1)

# 3) fresh App Store profile (old CI profiles removed)
NAME = "BuPlak CI"
old = must(call("GET", "/profiles?limit=200&filter[name]=" + urllib.request.quote(NAME)), "profil listesi")
for p in old.get("data", []):
    call("DELETE", f"/profiles/{p['id']}")
pr = must(call("POST", "/profiles", {"data": {"type": "profiles",
    "attributes": {"name": NAME, "profileType": "IOS_APP_STORE"},
    "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bid}},
                      "certificates": {"data": [{"type": "certificates", "id": cid}]}}}}), "profil oluşturma")
open(os.path.join(W, "profile.mobileprovision"), "wb").write(
    base64.b64decode(pr["data"]["attributes"]["profileContent"]))
print("Profil hazır.")
