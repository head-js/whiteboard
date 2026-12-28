package whiteboard

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

type client struct {
	baseURL string
	token   string
	http    *http.Client
}

func newClient(baseURL, token string) *client {
	return &client{
		baseURL: strings.TrimRight(baseURL, "/"),
		token:   token,
		http:    &http.Client{Timeout: 30 * time.Second},
	}
}

func (c *client) request(ctx context.Context, method, path string, input, output any) error {
	if strings.TrimSpace(c.baseURL) == "" || strings.TrimSpace(c.token) == "" {
		return fmt.Errorf("whiteboard service is not configured")
	}

	var body io.Reader
	if input != nil {
		payload, err := json.Marshal(input)
		if err != nil {
			return fmt.Errorf("whiteboard request is invalid")
		}
		body = bytes.NewReader(payload)
	}

	endpointURL := c.baseURL + "/api/v1/plugins/whiteboard/" + path
	httpRequest, err := http.NewRequestWithContext(ctx, method, endpointURL, body)
	if err != nil {
		return fmt.Errorf("whiteboard service request failed")
	}
	httpRequest.Header.Set("Accept", "application/json")
	httpRequest.Header.Set("Authorization", "Bearer "+c.token)
	if input != nil {
		httpRequest.Header.Set("Content-Type", "application/json")
	}

	response, err := c.http.Do(httpRequest)
	if err != nil {
		return fmt.Errorf("whiteboard service request failed")
	}
	defer response.Body.Close()
	if response.StatusCode < http.StatusOK || response.StatusCode >= http.StatusMultipleChoices {
		body, err := io.ReadAll(response.Body)
		if err != nil {
			return fmt.Errorf("whiteboard service returned %s: failed to read error response: %w", response.Status, err)
		}
		if detail := strings.TrimSpace(string(body)); detail != "" {
			return fmt.Errorf("whiteboard service returned %s: %s", response.Status, detail)
		}
		return fmt.Errorf("whiteboard service returned %s", response.Status)
	}
	if output != nil && response.StatusCode != http.StatusNoContent {
		if err := json.NewDecoder(response.Body).Decode(output); err != nil {
			return fmt.Errorf("whiteboard service returned an invalid response")
		}
	}
	return nil
}
