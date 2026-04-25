package com.tourism.finance.service;

import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

@Service
public class FinanceAnalyticsService {

    @Value("${finance.ml.base-url:http://localhost:8090}")
    private String mlBaseUrl;

    @Autowired
    private RestTemplate restTemplate;

    public Map<String, Object> fraudCheck(Map<String, Object> payload) {
        return restTemplate.postForObject(mlBaseUrl + "/fraud/score", payload, Map.class);
    }

    public Map<String, Object> forecast(Map<String, Object> payload) {
        return restTemplate.postForObject(mlBaseUrl + "/insights/forecast", payload, Map.class);
    }

    public Map<String, Object> segment(Map<String, Object> payload) {
        return restTemplate.postForObject(mlBaseUrl + "/insights/segment", payload, Map.class);
    }
}
