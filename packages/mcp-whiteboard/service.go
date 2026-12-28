package whiteboard

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"strings"
)

type service struct {
	client *client
}

func (s *service) listVisitNodes(ctx context.Context) ([]visitNode, error) {
	var nodes []visitNode
	if err := s.client.request(ctx, http.MethodGet, "visit-nodes", nil, &nodes); err != nil {
		return nil, err
	}
	if nodes == nil {
		nodes = []visitNode{}
	}
	return nodes, nil
}

func (s *service) createVisitNode(ctx context.Context, input visitNodeCreateInput) (visitNode, error) {
	var node visitNode
	err := s.client.request(ctx, http.MethodPost, "visit-nodes.create", input, &node)
	return node, err
}

func (s *service) updateVisitNode(ctx context.Context, input visitNodeUpdateInput) (visitNode, error) {
	if strings.TrimSpace(input.Id) == "" {
		return visitNode{}, errors.New("invalid visit node update input")
	}
	switch input.Type {
	case "Task", "Vision", "Wish":
	default:
		return visitNode{}, errors.New("Type must be Task, Vision or Wish")
	}
	if input.Progress != nil && (*input.Progress < 0 || *input.Progress > 100) {
		return visitNode{}, errors.New("Progress must be a percentage integer between 0 and 100")
	}
	var node visitNode
	err := s.client.request(ctx, http.MethodPut, "visit-nodes.update", input, &node)
	return node, err
}

func (s *service) deleteVisitNode(ctx context.Context, id string) error {
	if strings.TrimSpace(id) == "" {
		return errors.New("invalid visit node Id")
	}
	return s.client.request(ctx, http.MethodDelete, "visit-nodes.delete/"+url.PathEscape(id), nil, nil)
}

func (s *service) listVisitEdges(ctx context.Context) ([]visitEdge, error) {
	var edges []visitEdge
	if err := s.client.request(ctx, http.MethodGet, "visit-edges", nil, &edges); err != nil {
		return nil, err
	}
	if edges == nil {
		edges = []visitEdge{}
	}
	return edges, nil
}

func (s *service) createVisitEdge(ctx context.Context, input visitEdge) (visitEdge, error) {
	var edge visitEdge
	err := s.client.request(ctx, http.MethodPost, "visit-edge.create", input, &edge)
	return edge, err
}

func (s *service) deleteVisitEdge(ctx context.Context, input visitEdge) error {
	return s.client.request(ctx, http.MethodPost, "visit-edges.delete", input, nil)
}
