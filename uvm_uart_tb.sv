// ============================================================
// UVM TB — UART (Coverage-Closed) — virtual sequencer, TX/RX
// agents, run_phase that doesn't stop until coverage says so
// Portfolio project: "UVM TB — UART (Coverage-Closed)" (Hard)
// ============================================================
// Design decision: run_phase loops `while (coverage < 99.0)`
// instead of a fixed transaction count — "done" is defined by
// coverage, not by time or a number picked in advance.
// ============================================================

import uvm_pkg::*;
`include "uvm_macros.svh"

class uart_full_test extends uvm_test;
    `uvm_component_utils(uart_full_test)

    uart_env env; // virtual sequencer + TX/RX agents + coverage collector, defined elsewhere

    function new(string name, uvm_component parent);
        super.new(name, parent);
    endfunction

    function void build_phase(uvm_phase phase);
        super.build_phase(phase);
        env = uart_env::type_id::create("env", this);
    endfunction

    task run_phase(uvm_phase phase);
        uart_random_seq seq;
        phase.raise_objection(this);

        while (env.cov_collector.get_coverage() < 99.0) begin
            seq = uart_random_seq::type_id::create("seq");
            seq.start(env.vsqr.tx_sqr);
        end

        phase.drop_objection(this);
    endtask

    function void report_phase(uvm_phase phase);
        real cov = env.cov_collector.get_coverage();
        if (cov < 99.0)
            `uvm_fatal("COV", $sformatf("Coverage closure FAILED: %.1f%%", cov))
        else
            `uvm_info("COV", $sformatf("Coverage PASSED: %.1f%%", cov), UVM_NONE)
    endfunction
endclass
