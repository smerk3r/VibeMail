package dev.vibe.mail;

/** Validates non-secret mail provider configuration before OAuth integration is added. */
public record ProviderConfig(String provider, String clientId, String redirectUri) {
    public ProviderConfig {
        if (provider == null || provider.isBlank()) throw new IllegalArgumentException("provider is required");
        if (clientId == null || clientId.isBlank()) throw new IllegalArgumentException("clientId is required");
        if (redirectUri == null || !redirectUri.startsWith("https://")) {
            throw new IllegalArgumentException("redirectUri must use HTTPS");
        }
    }
}
